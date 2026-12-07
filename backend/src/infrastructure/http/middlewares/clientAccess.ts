import type { Request } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma/PrismaClient';
import { AppError } from './errorHandler';

export function clientScope(user: NonNullable<Request['user']>): Prisma.ClientWhereInput {
  if (user.role === 'SUPER_ADMIN') return {};
  if (user.role === 'USER' && user.clientId) return { id: user.clientId };
  return { responsibleId: user.id };
}

export async function requireClient(user: NonNullable<Request['user']>, clientId: string) {
  const client = await prisma.client.findFirst({
    where: { AND: [{ id: clientId }, clientScope(user)] },
    select: { id: true },
  });
  if (!client) throw new AppError('Cliente não encontrado', 404);
}
