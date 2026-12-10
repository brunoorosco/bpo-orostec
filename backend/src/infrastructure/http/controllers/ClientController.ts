import { Request, Response } from 'express';
import { PrismaClient } from '../../database/prisma/PrismaClient';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { cashFlowClientScope, clientScope, portfolioClientScope } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';

const prisma = PrismaClient.getInstance();

const createClientSchema = z.object({
  name: z.string().min(3),
  email: z.string().email(),
  phone: z.string(),
  cnpj: z.string(),
  address: z.string().optional(),
  plan: z.string(),
  monthlyValue: z.number().nonnegative(),
  notes: z.string().optional(),
  responsibleId: z.string().optional(),
});

const updateClientSchema = createClientSchema.partial();

async function resolveResponsible(req: Request, requestedId?: string) {
  const actor = req.user!;
  if (actor.role !== 'SUPER_ADMIN' || !requestedId) return undefined;

  const responsible = await prisma.user.findFirst({
    where: { id: requestedId, role: { in: ['ADMIN', 'SUPER_ADMIN'] }, active: true },
    select: { id: true },
  });
  if (!responsible) throw new AppError('Selecione um administrador ativo', 400);
  return responsible.id;
}

function handleDuplicateClient(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    throw new AppError('CNPJ já cadastrado neste espaço', 409);
  }
  throw error;
}

async function enforceClientLimit(tx: Prisma.TransactionClient, ownerId: string) {
  await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${ownerId} FOR UPDATE`;
  const subscription = await tx.saasSubscription.findUnique({
    where: { userId: ownerId },
    include: { plan: { select: { maxClients: true } } },
  });
  if (!subscription) return;

  const maxClients = subscription.plan.maxClients;
  if (maxClients > 0 && await tx.client.count({ where: { responsibleId: ownerId, isOwnCompany: false } }) >= maxClients) {
    throw new AppError(`Este plano permite até ${maxClients} clientes. Escolha um plano com limite maior.`, 409);
  }
}

const companyProfile = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.union([z.literal(''), z.string().email()]),
  phone: z.string().trim().max(30),
  cnpj: z.string().trim().regex(/^(?:\d{14}|\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})?$/),
  address: z.string().trim().max(250),
});

const companyFields = {
  id: true, name: true, email: true, phone: true, cnpj: true, address: true,
} as const;

export class ClientController {
  async myCompany(req: Request, res: Response) {
    const company = await prisma.client.findFirst({
      where: { id: `company-${req.user!.id}`, responsibleId: req.user!.id, isOwnCompany: true },
      select: companyFields,
    });
    return res.json(company);
  }

  async saveMyCompany(req: Request, res: Response) {
    const ownerId = req.user!.id;
    const id = `company-${ownerId}`;
    const data = companyProfile.parse(req.body);
    const company = await prisma.client.upsert({
      where: { id },
      create: {
        id, ...data, responsibleId: ownerId, isOwnCompany: true,
        plan: 'Empresa própria', monthlyValue: 0,
      },
      update: data,
      select: companyFields,
    });
    return res.json(company);
  }

  async list(req: Request, res: Response) {
    const { search, status } = req.query;

    const scope = req.query.scope === 'portfolio' ? portfolioClientScope
      : req.query.includeOwnCompany === 'true' ? cashFlowClientScope : clientScope;
    const where: Prisma.ClientWhereInput = { AND: scope(req.user!) };

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
        { cnpj: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = z.string().parse(status);
    }

    const clients = await prisma.client.findMany({
      where,
      include: {
        responsible: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return res.json(clients);
  }

  async show(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const where: any = { id, AND: clientScope(req.user!) };

    const client = await prisma.client.findFirst({
      where,
      include: {
        responsible: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
        reconciliations: {
          where: { client: portfolioClientScope(req.user!) },
          take: 5,
          orderBy: { createdAt: 'desc' },
        },
        cashFlows: {
          take: 10,
          orderBy: { date: 'desc' },
        },
      },
    });

    if (!client) {
      throw new AppError('Cliente não encontrado', 404);
    }

    return res.json(client);
  }

  async create(req: Request, res: Response) {
    const { responsibleId, ...data } = createClientSchema.parse(req.body);

    const ownerId = await resolveResponsible(req, responsibleId) ?? req.user!.id;
    const client = await prisma.$transaction(async tx => {
      await enforceClientLimit(tx, ownerId);
      return tx.client.create({
        data: { ...data, status: 'active', responsibleId: ownerId },
        include: { responsible: { select: { id: true, name: true, email: true } } },
      });
    }).catch(handleDuplicateClient);

    return res.status(201).json(client);
  }

  async update(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    const { responsibleId, ...data } = updateClientSchema.parse(req.body);

    const where: any = { id, AND: clientScope(req.user!) };

    const clientExists = await prisma.client.findFirst({ where });

    if (!clientExists) {
      throw new AppError('Cliente não encontrado', 404);
    }

    const ownerId = await resolveResponsible(req, responsibleId);
    const client = await prisma.$transaction(async tx => {
      if (ownerId && ownerId !== clientExists.responsibleId) {
        await enforceClientLimit(tx, ownerId);
      }
      return tx.client.update({
        where,
        data: { ...data, responsibleId: ownerId },
        include: { responsible: { select: { id: true, name: true, email: true } } },
      });
    }).catch(handleDuplicateClient);

    return res.json(client);
  }

  async delete(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const where: any = { id, AND: clientScope(req.user!) };

    const clientExists = await prisma.client.findFirst({ where });

    if (!clientExists) {
      throw new AppError('Cliente não encontrado', 404);
    }

    await prisma.client.delete({
      where,
    });

    return res.status(204).send();
  }

  async deactivate(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const where: any = { id, AND: clientScope(req.user!) };

    const client = await prisma.client.findFirst({ where });

    if (!client) {
      throw new AppError('Cliente não encontrado', 404);
    }

    const updated = await prisma.client.update({
      where,
      data: { status: 'inactive' },
    });

    return res.json(updated);
  }
}
