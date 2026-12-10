import { Request, Response } from 'express';
import { PrismaClient } from '../../database/prisma/PrismaClient';
import { z } from 'zod';
import { portfolioClientScope, requirePortfolioClient } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';

const prisma = PrismaClient.getInstance();

const createReconciliationSchema = z.object({
  clientId: z.string(),
  bank: z.string(),
  account: z.string().optional(),
  period: z.string(),
  startBalance: z.number(),
  responsible: z.string().optional(),
  dueDate: z.string().optional(),
  observations: z.string().optional(),
});

export class ReconciliationController {
  async list(req: Request, res: Response) {
    const { clientId, status } = req.query;
    const scope = { client: portfolioClientScope(req.user!) };

    const where: any = { ...scope };

    if (typeof clientId === 'string') {
      where.clientId = clientId;
    }

    if (status) {
      where.status = status;
    }

    const reconciliations = await prisma.reconciliation.findMany({
      where,
      include: {
        client: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            transactions: true,
            divergences: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return res.json(reconciliations);
  }

  async show(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    const scope = { client: portfolioClientScope(req.user!) };

    const where: any = { id, ...scope };

    const reconciliation = await prisma.reconciliation.findFirst({
      where,
      include: {
        client: true,
        transactions: {
          orderBy: { date: 'desc' },
          include: { cashFlowMovement: { select: { id: true, date: true, description: true, amount: true } } },
        },
        divergences: {
          orderBy: { date: 'desc' },
        },
      },
    });

    if (!reconciliation) {
      throw new AppError('Reconciliação não encontrada', 404);
    }

    return res.json(reconciliation);
  }

  async create(req: Request, res: Response) {
    const data = createReconciliationSchema.parse(req.body);

    await requirePortfolioClient(req.user!, data.clientId);

    const reconciliation = await prisma.reconciliation.create({
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        status: 'PENDING',
      },
      include: {
        client: true,
      },
    });

    return res.status(201).json(reconciliation);
  }

  async update(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    const data = createReconciliationSchema.partial().extend({
      status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'DELAYED']).optional(),
      startDate: z.string().optional(),
      dueDate: z.string().nullable().optional(),
      responsible: z.string().nullable().optional(),
      observations: z.string().nullable().optional(),
      endBalance: z.number().nullable().optional(),
      bankBalance: z.number().nullable().optional(),
      systemBalance: z.number().nullable().optional(),
      difference: z.number().nullable().optional(),
    }).parse(req.body);

    if (data.clientId) {
      await requirePortfolioClient(req.user!, data.clientId);
    }

    const scope = { client: portfolioClientScope(req.user!) };
    const where: any = { id, ...scope };

    const reconciliation = await prisma.$transaction(async tx => {
      const locked = await tx.reconciliation.updateMany({ where, data: { updatedAt: new Date() } });
      if (!locked.count) throw new AppError('Reconciliação não encontrada', 404);
      const existing = await tx.reconciliation.findUniqueOrThrow({
        where: { id }, include: { _count: { select: { transactions: true } } },
      });
      if (data.clientId && data.clientId !== existing.clientId && existing._count.transactions) {
        throw new AppError('O cliente não pode mudar após o registro de transações.', 409);
      }
      return tx.reconciliation.update({
        where: { id },
        data: {
          ...data,
          dueDate: data.dueDate === null ? null : data.dueDate ? new Date(data.dueDate) : undefined,
          startDate: data.startDate ? new Date(data.startDate) : undefined,
          completedAt: data.status === 'COMPLETED' ? existing.completedAt ?? new Date()
            : data.status ? null : undefined,
        },
        include: { client: true },
      });
    });

    return res.json(reconciliation);
  }

  async delete(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const scope = { client: portfolioClientScope(req.user!) };
    const where: any = { id, ...scope };

    const existing = await prisma.reconciliation.findFirst({ where });

    if (!existing) {
      throw new AppError('Reconciliação não encontrada', 404);
    }

    await prisma.reconciliation.delete({
      where,
    });

    return res.status(204).send();
  }
}
