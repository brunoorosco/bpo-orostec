import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma/PrismaClient';
import { AppError } from './errorHandler';

type Actor = NonNullable<Request['user']>;

export function clientScope(user: Actor): Prisma.ClientWhereInput {
  if (user.role === 'USER') {
    const owner = user.workspaceOwner;
    if (!owner?.active || owner.role === 'USER') return { id: { in: [] } };
    return {
      responsibleId: owner.id,
      isOwnCompany: false,
      ...(user.allClients ? {} : { id: { in: user.clientIds } }),
    };
  }
  return { responsibleId: user.id, isOwnCompany: false };
}

export function cashFlowClientScope(user: Actor): Prisma.ClientWhereInput {
  if (user.role === 'USER') return clientScope(user);
  return {
    OR: [clientScope(user), { responsibleId: user.id, isOwnCompany: true }],
  };
}

export async function requireClient(user: Actor, clientId: string, includeOwnCompany = false) {
  const scope = includeOwnCompany ? cashFlowClientScope(user) : clientScope(user);
  const client = await prisma.client.findFirst({
    where: { AND: [{ id: clientId }, scope] },
    select: { id: true },
  });
  if (!client) throw new AppError('Cliente não encontrado', 404);
}
