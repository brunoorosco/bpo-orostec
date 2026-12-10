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

export class UserController {
  constructor(private readonly platform = false) {}

  private managedUsers(actor: NonNullable<Request['user']>): Prisma.UserWhereInput {
    if (this.platform) return { role: { in: ['ADMIN', 'SUPER_ADMIN'] } };
    return { role: 'USER', client: { responsibleId: actor.id, isOwnCompany: false } };
  }

  private async validateAssignment(actor: NonNullable<Request['user']>, role: string, clientId: string | null) {
    if (this.platform) {
      if (role === 'USER' || clientId) throw new AppError('Selecione um perfil administrativo da plataforma', 400);
      return;
    }

    if (role !== 'USER') throw new AppError('Selecione o perfil de usuário vinculado ao cliente', 403);
    if (!clientId) throw new AppError('Selecione um cliente do seu espaço', 400);
    await requireClient(actor, clientId);
  }

  async list(req: Request, res: Response) {
    const users = await prisma.user.findMany({
      where: this.managedUsers(req.user!),
      select: userFields,
      orderBy: { name: 'asc' },
    });
    return res.json(users);
  }

  async show(req: Request, res: Response) {
    const user = await prisma.user.findFirst({
      where: { id: z.string().parse(req.params.id), AND: this.managedUsers(req.user!) },
      select: userFields,
    });
    if (!user) throw new AppError('Usuário não encontrado', 404);
    return res.json(user);
  }

  async create(req: Request, res: Response) {
    const actor = req.user!;
    const { name, email, password, role = this.platform ? 'ADMIN' : 'USER', active = true, clientId = null } =
      createInput.parse(req.body);

    await this.validateAssignment(actor, role, clientId);
    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(password, 10), role, active, clientId },
      select: userFields,
    });
    return res.status(201).json(user);
  }

  async update(req: Request, res: Response) {
    const actor = req.user!;
    const where = { id: z.string().parse(req.params.id), AND: this.managedUsers(actor) };
    const input = userInput.partial().parse(req.body);
    const current = await prisma.user.findFirst({ where, select: userFields });
    if (!current) throw new AppError('Usuário não encontrado', 404);

    const role = input.role ?? current.role;
    const active = input.active ?? current.active;
    const clientId = input.clientId === undefined ? current.clientId : input.clientId;
    if (current.id === actor.id && (role !== current.role || !active)) {
      throw new AppError('Você precisa manter seu próprio acesso administrativo ativo', 400);
    }
    await this.validateAssignment(actor, role, clientId);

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
      where: { id: z.string().parse(req.params.id), AND: this.managedUsers(actor) },
    });
    if (!result.count) throw new AppError('Usuário não encontrado', 404);
    return res.status(204).send();
  }
}
