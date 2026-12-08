import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../../database/prisma/PrismaClient';
import { AppError } from './errorHandler';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: 'SUPER_ADMIN' | 'ADMIN' | 'USER';
        clientId: string | null;
        selfRegistered: boolean;
        subscription: {
          status: string;
          trialEndsAt: Date | null;
          currentPeriodEnd: Date;
          plan: { maxClients: number };
        } | null;
      };
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    throw new AppError('Token não fornecido', 401);
  }

  let userId: string;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!, { algorithms: ['HS256'] });
    if (typeof decoded === 'string' || typeof decoded.userId !== 'string') {
      throw new Error('Token inválido');
    }
    userId = decoded.userId;
  } catch {
    throw new AppError('Token inválido', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true, email: true, role: true, active: true, clientId: true, selfRegistered: true,
      subscription: {
        select: {
          status: true, trialEndsAt: true, currentPeriodEnd: true,
          plan: { select: { maxClients: true } },
        },
      },
    },
  });

  if (!user?.active) {
    throw new AppError('Acesso inativo', 401);
  }

  req.user = user;
  next();
}

export function adminMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    throw new AppError('Não autorizado', 401);
  }

  if (req.user.role !== 'SUPER_ADMIN' && req.user.role !== 'ADMIN') {
    throw new AppError('Acesso negado. Apenas administradores.', 403);
  }

  return next();
}

export function superAdminMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    throw new AppError('Não autorizado', 401);
  }

  if (req.user.role !== 'SUPER_ADMIN') {
    throw new AppError('Acesso negado. Apenas super administradores.', 403);
  }

  return next();
}
