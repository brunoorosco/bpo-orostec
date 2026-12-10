import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../database/prisma/PrismaClient';
import { portfolioClientScope } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';
import { normalized, parseStatement } from './bankStatement';

const statementInput = z.object({
  format: z.enum(['ofx', 'csv']),
  content: z.string().min(1).max(85_000),
});

function reconciliationScope(req: Request) {
  return { id: z.string().parse(req.params.id), client: portfolioClientScope(req.user!) };
}

async function lockOpenReconciliation(tx: Prisma.TransactionClient, where: ReturnType<typeof reconciliationScope>) {
  const result = await tx.reconciliation.updateMany({
    where: { ...where, status: { not: 'COMPLETED' } },
    data: { updatedAt: new Date() },
  });
  if (result.count) return;
  const exists = await tx.reconciliation.findFirst({ where, select: { id: true } });
  throw exists
    ? new AppError('Reabra a conciliação para alterar o extrato.', 409)
    : new AppError('Conciliação não encontrada.', 404);
}

const day = 86_400_000;

function dayStart(date: Date) {
  return Date.parse(date.toISOString().slice(0, 10));
}

function matchingDates(date: Date) {
  const start = dayStart(date);
  return { gte: new Date(start - 3 * day), lt: new Date(start + 4 * day) };
}

export class StatementController {
  async preview(req: Request, res: Response) {
    const where = reconciliationScope(req);
    const reconciliation = await prisma.reconciliation.findFirst({
      where, select: { id: true, status: true },
    });
    if (!reconciliation) throw new AppError('Conciliação não encontrada.', 404);
    if (reconciliation.status === 'COMPLETED') throw new AppError('Reabra a conciliação para importar.', 409);

    const { format, content } = statementInput.parse(req.body);
    const rows = parseStatement(format, content);
    const existing = await prisma.reconciliationTransaction.findMany({
      where: { reconciliationId: where.id, importKey: { in: rows.map(row => row.importKey) } },
      select: { importKey: true },
    });
    const seen = new Set(existing.map(row => row.importKey));
    return res.json(rows.map(row => {
      const duplicate = seen.has(row.importKey);
      seen.add(row.importKey);
      return { ...row, duplicate };
    }));
  }

  async import(req: Request, res: Response) {
    const where = reconciliationScope(req);
    const { format, content } = statementInput.parse(req.body);
    const rows = parseStatement(format, content);
    const imported = await prisma.$transaction(async tx => {
      await lockOpenReconciliation(tx, where);
      const inserted = await tx.reconciliationTransaction.createMany({
        data: rows.map(row => ({ ...row, date: new Date(row.date), reconciliationId: where.id })),
        skipDuplicates: true,
      });
      if (inserted.count) {
        await tx.reconciliation.updateMany({
          where: { id: where.id, status: 'PENDING' },
          data: { status: 'IN_PROGRESS' },
        });
      }
      return inserted.count;
    });
    return res.json({ imported, duplicates: rows.length - imported });
  }

  async suggestions(req: Request, res: Response) {
    const where = reconciliationScope(req);
    const transaction = await prisma.reconciliationTransaction.findFirst({
      where: { id: z.string().parse(req.params.transactionId), reconciliation: where },
      include: { reconciliation: { select: { clientId: true } } },
    });
    if (!transaction) throw new AppError('Transação não encontrada.', 404);

    const date = dayStart(transaction.date);
    const moves = await prisma.cashFlowMovement.findMany({
      where: {
        clientId: transaction.reconciliation.clientId,
        type: transaction.type === 'CREDIT' ? 'ENTRADA' : 'SAIDA',
        amount: transaction.amount,
        status: 'confirmed',
        date: matchingDates(transaction.date),
        reconciliationTransaction: null,
      },
      select: { id: true, date: true, description: true, amount: true },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
    });
    const description = normalized(transaction.description);
    const rank = (movement: typeof moves[number]) =>
      Math.abs(dayStart(movement.date) - date) / day +
      (normalized(movement.description) === description ? 0 : 4);

    return res.json(moves.sort((a, b) => rank(a) - rank(b)).slice(0, 10));
  }

  async link(req: Request, res: Response) {
    const where = reconciliationScope(req);
    const id = z.string().parse(req.params.transactionId);
    const { movementId } = z.object({ movementId: z.string().min(1).nullable() }).parse(req.body);
    try {
      await prisma.$transaction(async tx => {
        await lockOpenReconciliation(tx, where);
        const transaction = await tx.reconciliationTransaction.findFirst({
          where: { id, reconciliationId: where.id },
          include: { reconciliation: { select: { clientId: true } } },
        });
        if (!transaction) throw new AppError('Transação não encontrada.', 404);
        if (transaction.cashFlowMovementId === movementId) return;
        if (movementId) {
          if (transaction.cashFlowMovementId) throw new AppError('Remova o vínculo atual antes de escolher outro.', 409);
          const movement = await tx.cashFlowMovement.updateMany({
            where: {
              id: movementId,
              clientId: transaction.reconciliation.clientId,
              type: transaction.type === 'CREDIT' ? 'ENTRADA' : 'SAIDA',
              amount: transaction.amount,
              status: 'confirmed',
              date: matchingDates(transaction.date),
              reconciliationTransaction: null,
            },
            data: { updatedAt: new Date() },
          });
          if (!movement.count) throw new AppError('Movimentação indisponível para este vínculo.', 409);
        }
        await tx.reconciliationTransaction.update({
          where: { id },
          data: { cashFlowMovementId: movementId },
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2003'].includes(error.code)) {
        throw new AppError('Movimentação indisponível para este vínculo.', 409);
      }
      throw error;
    }
    return res.status(204).send();
  }
}
