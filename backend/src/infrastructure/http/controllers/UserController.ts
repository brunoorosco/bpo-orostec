import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../database/prisma/PrismaClient';
import { requireClient } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';

const userFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  clientId: true,
  createdAt: true,
  updatedAt: true,
} as const;

const userInput = z.object({
  name: z.string().trim().min(3),
  email: z.string().trim().email().transform(email => email.toLowerCase()),
  password: z.string().min(6).refine(password => Buffer.byteLength(password) <= 72),
  role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']),
  active: z.boolean(),
  clientId: z.string().min(1).nullable(),
});

const createInput = userInput.partial({ role: true, active: true, clientId: true });

function managedUsers(actor: NonNullable<Request['user']>): Prisma.UserWhereInput {
  if (actor.role === 'SUPER_ADMIN') return {};
  return { role: 'USER', client: { responsibleId: actor.id, isOwnCompany: false } };
}

async function validateAssignment(
  actor: NonNullable<Request['user']>,
  role: string,
  clientId: string | null,
  active: boolean,
) {
  if (actor.role !== 'SUPER_ADMIN' && role !== 'USER') {
    throw new AppError('Apenas o super-admin pode atribuir esse perfil', 403);
  }
  if (role !== 'USER' && clientId) {
    throw new AppError('O vínculo com cliente é destinado ao perfil Usuário', 400);
  }
  if (role === 'USER' && active && !clientId) {
    throw new AppError('Selecione o cliente para liberar o acesso', 400);
  }
  if (clientId) await requireClient(actor, clientId);
}

export class UserController {
  async list(req: Request, res: Response) {
    const users = await prisma.user.findMany({
      where: managedUsers(req.user!),
      select: userFields,
      orderBy: { name: 'asc' },
    });
    return res.json(users);
  }

  async show(req: Request, res: Response) {
    const user = await prisma.user.findFirst({
      where: { id: z.string().parse(req.params.id), AND: managedUsers(req.user!) },
      select: userFields,
    });
    if (!user) throw new AppError('Usuário não encontrado', 404);
    return res.json(user);
  }

  async create(req: Request, res: Response) {
    const actor = req.user!;
    const { name, email, password, role = 'USER', active = true, clientId = null } =
      createInput.parse(req.body);

    await validateAssignment(actor, role, clientId, active);
    if (actor.role === 'ADMIN' && !clientId) {
      throw new AppError('Selecione um cliente do seu espaço', 400);
    }
    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(password, 10), role, active, clientId },
      select: userFields,
    });
    return res.status(201).json(user);
  }

  async update(req: Request, res: Response) {
    const actor = req.user!;
    const where = { id: z.string().parse(req.params.id), AND: managedUsers(actor) };
    const input = userInput.partial().parse(req.body);
    const current = await prisma.user.findFirst({ where, select: userFields });
    if (!current) throw new AppError('Usuário não encontrado', 404);

    const role = input.role ?? current.role;
    const active = input.active ?? current.active;
    const clientId = input.clientId === undefined ? current.clientId : input.clientId;
    if (current.id === actor.id && (role !== current.role || !active)) {
      throw new AppError('Você precisa manter seu próprio acesso administrativo ativo', 400);
    }
    if (actor.role === 'ADMIN' && !clientId) {
      throw new AppError('Selecione um cliente do seu espaço', 400);
    }
    if (input.role !== undefined || input.clientId !== undefined || input.active === true) {
      await validateAssignment(actor, role, clientId, active);
    }

    const user = await prisma.user.update({
      where,
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        active: input.active,
        clientId: input.clientId,
        password: input.password ? await bcrypt.hash(input.password, 10) : undefined,
        ...(input.email && input.email !== current.email ? { googleId: null } : {}),
      },
      select: userFields,
    });
    return res.json(user);
  }

  async delete(req: Request, res: Response) {
    const actor = req.user!;
    if (actor.id === req.params.id) {
      throw new AppError('Você precisa manter seu próprio acesso administrativo', 400);
    }
    const result = await prisma.user.deleteMany({
      where: { id: z.string().parse(req.params.id), AND: managedUsers(actor) },
    });
    if (!result.count) throw new AppError('Usuário não encontrado', 404);
    return res.status(204).send();
  }
}
