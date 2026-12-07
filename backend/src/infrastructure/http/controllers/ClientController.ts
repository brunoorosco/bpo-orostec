import { Request, Response } from 'express';
import { PrismaClient } from '../../database/prisma/PrismaClient';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { clientScope } from '../middlewares/clientAccess';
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

export class ClientController {
  async list(req: Request, res: Response) {
    const { search, status } = req.query;

    const where: any = { ...clientScope(req.user!) };

    if (search) {
      where.OR = [
        { name: { contains: search as string, mode: 'insensitive' } },
        { email: { contains: search as string, mode: 'insensitive' } },
        { cnpj: { contains: search as string, mode: 'insensitive' } },
      ];
    }

    if (status) {
      where.status = status;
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

    const client = await prisma.client.create({
      data: {
        ...data,
        status: 'active',
        responsibleId: await resolveResponsible(req, responsibleId) ?? req.user!.id,
      },
      include: {
        responsible: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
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

    const client = await prisma.client.update({
      where,
      data: {
        ...data,
        responsibleId: await resolveResponsible(req, responsibleId),
      },
      include: {
        responsible: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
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
