import { Request, Response } from 'express';
import { PrismaClient } from '../../database/prisma/PrismaClient';
import { z } from 'zod';
import { cashFlowClientScope, requireClient } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';
import { CashFlowCache } from '../../cache/CashFlowCache';

const prisma = PrismaClient.getInstance();

const createCashFlowSchema = z.object({
  clientId: z.string(),
  type: z.enum(['ENTRADA', 'SAIDA']),
  description: z.string(),
  amount: z.number().positive(),
  date: z.string(),
  category: z.string().optional(),
  document: z.string().optional(),
  observation: z.string().optional(),
});

const cashFlowQuery = z.object({
  clientId: z.string().min(1).optional(),
  type: z.enum(['ENTRADA', 'SAIDA']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export class CashFlowController {
  private cache = CashFlowCache.getInstance();

  async list(req: Request, res: Response) {
    const { clientId, type, startDate, endDate } = cashFlowQuery.parse(req.query);

    if (clientId) {
      await requireClient(req.user!, clientId, true);
    }

    const cacheKey = `list:${clientId || 'all'}:${type || 'all'}:${startDate || ''}:${endDate || ''}`;

    if (clientId) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }
    }

    const userScope = { client: cashFlowClientScope(req.user!) };
    const where: any = { ...userScope };

    if (clientId) {
      where.clientId = clientId;
    }

    if (type) {
      where.type = type;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lte = new Date(endDate);
      }
    }

    const movements = await prisma.cashFlowMovement.findMany({
      where,
      include: {
        client: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        date: 'desc',
      },
    });

    if (clientId) {
      this.cache.set(cacheKey, movements);
    }

    return res.json(movements);
  }

  async show(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const userScope = { client: cashFlowClientScope(req.user!) };

    const movement = await prisma.cashFlowMovement.findFirst({
      where: { id, ...userScope },
      include: {
        client: true,
      },
    });

    if (!movement) {
      throw new AppError('Movimentação não encontrada', 404);
    }

    return res.json(movement);
  }

  async create(req: Request, res: Response) {
    const data = createCashFlowSchema.parse(req.body);

    await requireClient(req.user!, data.clientId, true);

    const movement = await prisma.cashFlowMovement.create({
      data: {
        ...data,
        date: new Date(data.date),
        status: 'confirmed',
      },
      include: {
        client: true,
      },
    });

    this.cache.clear(data.clientId);

    return res.status(201).json(movement);
  }

  async update(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    const data = createCashFlowSchema.partial().extend({
      status: z.string().optional(),
    }).parse(req.body);

    if (data.clientId) {
      await requireClient(req.user!, data.clientId, true);
    }

    const userScope = { client: cashFlowClientScope(req.user!) };

    const { movement, previousClientId } = await prisma.$transaction(async tx => {
      const locked = await tx.cashFlowMovement.updateMany({
        where: { id, ...userScope },
        data: { updatedAt: new Date() },
      });
      if (!locked.count) throw new AppError('Movimentação não encontrada', 404);

      const existing = await tx.cashFlowMovement.findUniqueOrThrow({
        where: { id },
        select: { clientId: true, financialAccountId: true, reconciliationTransaction: { select: { id: true } } },
      });
      if (existing.financialAccountId) {
        throw new AppError('Edite ou estorne a baixa em Contas a pagar e receber.', 409);
      }
      if (existing.reconciliationTransaction) {
        throw new AppError('Remova o vínculo na conciliação antes de editar esta movimentação.', 409);
      }
      const movement = await tx.cashFlowMovement.update({
        where: { id },
        data: { ...data, date: data.date ? new Date(data.date) : undefined },
        include: { client: true },
      });
      return { movement, previousClientId: existing.clientId };
    });

    this.cache.clear(previousClientId);
    if (data.clientId && data.clientId !== previousClientId) {
      this.cache.clear(data.clientId);
    }

    return res.json(movement);
  }

  async delete(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const userScope = { client: cashFlowClientScope(req.user!) };

    const movement = await prisma.cashFlowMovement.findFirst({
      where: { id, ...userScope },
      select: { clientId: true, financialAccountId: true },
    });

    if (!movement) {
      throw new AppError('Movimentação não encontrada', 404);
    }

    if (movement.financialAccountId) {
      throw new AppError('Estorne a baixa em Contas a pagar e receber.', 409);
    }

    await prisma.cashFlowMovement.delete({
      where: { id, ...userScope },
    });

    this.cache.clear(movement.clientId);
    return res.status(204).send();
  }

  async summary(req: Request, res: Response) {
    const { clientId, startDate, endDate } = cashFlowQuery.parse(req.query);

    if (clientId) {
      await requireClient(req.user!, clientId, true);
    }

    const cacheKey = `summary:${clientId || 'all'}:${startDate || ''}:${endDate || ''}`;

    if (clientId) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return res.json(cached);
      }
    }

    const userScope = { client: cashFlowClientScope(req.user!) };
    const where: any = { ...userScope };

    if (clientId) {
      where.clientId = clientId;
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        where.date.lte = new Date(endDate);
      }
    }

    const movements = await prisma.cashFlowMovement.findMany({
      where,
    });

    const entradas = movements
      .filter(m => m.type === 'ENTRADA')
      .reduce((sum, m) => sum + Number(m.amount), 0);

    const saidas = movements
      .filter(m => m.type === 'SAIDA')
      .reduce((sum, m) => sum + Number(m.amount), 0);

    const result = {
      entradas,
      saidas,
      saldo: entradas - saidas,
      totalMovimentos: movements.length,
    };

    if (clientId) {
      this.cache.set(cacheKey, result);
    }

    return res.json(result);
  }
}
