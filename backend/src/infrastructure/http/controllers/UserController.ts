import type { Request, Response } from 'express';
import type { Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../database/prisma/PrismaClient';
import { clientScope } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';

const userFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  clientId: true,
  workspaceAdmin: true,
  allClients: true,
  clientIds: true,
  createdAt: true,
  updatedAt: true,
} as const;

const userInput = z.object({
  name: z.string().trim().min(3),
  email: z.string().trim().email().transform(email => email.toLowerCase()),
  password: z.string().min(6).refine(password => Buffer.byteLength(password) <= 72),
  role: z.enum(['USER', 'ADMIN', 'SUPER_ADMIN']),
  active: z.boolean(),
  clientId: z.string().min(1).nullable().optional(),
  workspaceAdmin: z.boolean().optional(),
  allClients: z.boolean().optional(),
  clientIds: z.array(z.string().min(1)).optional(),
});

const createInput = userInput.partial({ role: true, active: true });

export class UserController {
  constructor(private readonly platform = false) {}

  private managedUsers(actor: NonNullable<Request['user']>): Prisma.UserWhereInput {
    if (this.platform) return { role: { in: ['ADMIN', 'SUPER_ADMIN'] } };
    return { role: 'USER', workspaceOwnerId: actor.id };
  }

  private async workspaceAccess(
    actor: NonNullable<Request['user']>,
    role: string,
    active: boolean,
    input: Partial<z.infer<typeof userInput>>,
    current?: { clientIds: string[]; allClients: boolean; workspaceAdmin: boolean },
  ) {
    if (this.platform) {
      if (role === 'USER' || input.clientId) throw new AppError('Selecione um perfil administrativo da plataforma', 400);
      return {};
    }

    if (role !== 'USER') throw new AppError('Use um perfil de acesso da carteira.', 403);
    const allClients = input.allClients ?? (input.clientId !== undefined ? false : current?.allClients ?? false);
    const legacyIds = input.clientId === undefined ? current?.clientIds ?? [] : input.clientId ? [input.clientId] : [];
    const requested = allClients ? [] : [...new Set(input.clientIds ?? legacyIds)];
    const clients = requested.length ? await prisma.client.findMany({
      where: { AND: [clientScope(actor), { id: { in: requested } }] },
      select: { id: true },
    }) : [];
    if (clients.length !== requested.length && (input.clientIds !== undefined || input.clientId !== undefined)) {
      throw new AppError('Selecione apenas clientes da sua carteira.', 404);
    }
    if (!allClients && !clients.length && active) {
      throw new AppError('Selecione pelo menos um cliente para liberar o acesso.', 400);
    }
    return {
      workspaceOwnerId: actor.id,
      workspaceAdmin: input.workspaceAdmin ?? current?.workspaceAdmin ?? false,
      allClients,
      clientIds: clients.map(client => client.id),
      clientId: clients.length === 1 ? clients[0].id : null,
    };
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
    const input = createInput.parse(req.body);
    const { name, email, password, role = this.platform ? 'ADMIN' : 'USER', active = true } = input;
    const access = await this.workspaceAccess(actor, role, active, input);
    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(password, 10), role, active, ...access },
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
    if (current.id === actor.id && (role !== current.role || !active)) {
      throw new AppError('Você precisa manter seu próprio acesso administrativo ativo', 400);
    }
    const access = await this.workspaceAccess(actor, role, active, input, current);

    const user = await prisma.user.update({
      where,
      data: {
        name: input.name,
        email: input.email,
        role: input.role,
        active: input.active,
        ...access,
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
