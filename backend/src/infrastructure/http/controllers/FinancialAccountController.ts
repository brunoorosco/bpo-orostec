import type { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma/PrismaClient';
import { CashFlowCache } from '../../cache/CashFlowCache';
import { cashFlowClientScope, requireClient } from '../middlewares/clientAccess';
import { AppError } from '../middlewares/errorHandler';

const dateOnly = z.string().date().transform(value => new Date(value));
const fields = z.object({
  type: z.enum(['ENTRADA', 'SAIDA']),
  description: z.string().trim().min(1).max(255),
  amount: z.string().regex(/^\d{1,13}(\.\d{1,2})?$/).refine(value => Number(value) > 0),
  dueDate: dateOnly,
  category: z.string().trim().max(100).nullable().optional(),
});
const version = z.number().int().nonnegative();
const include = { client: { select: { id: true, name: true } } } as const;
const cache = CashFlowCache.getInstance();

export class FinancialAccountController {
  async list(req: Request, res: Response) {
    const accounts = await prisma.financialAccount.findMany({
      where: { client: cashFlowClientScope(req.user!) },
      include,
      orderBy: [{ dueDate: 'asc' }, { id: 'asc' }],
    });
    return res.json(accounts);
  }

  async create(req: Request, res: Response) {
    const data = fields.extend({ clientId: z.string().min(1) }).parse(req.body);
    await requireClient(req.user!, data.clientId, true);
    const account = await prisma.financialAccount.create({ data, include });
    return res.status(201).json(account);
  }

  async update(req: Request, res: Response) {
    const { version: expectedVersion, ...data } = fields.extend({ version }).parse(req.body);
    const where = { id: z.string().parse(req.params.id), client: cashFlowClientScope(req.user!) };
    const account = await prisma.$transaction(async tx => {
      const existing = await tx.financialAccount.findFirst({ where, select: { id: true } });
      if (!existing) throw new AppError('Conta não encontrada', 404);
      const result = await tx.financialAccount.updateMany({
        where: { ...where, version: expectedVersion, settledOn: null },
        data: { ...data, version: { increment: 1 } },
      });
      if (!result.count) throw new AppError('A conta mudou. Atualize a lista antes de editar.', 409);
      return tx.financialAccount.findUniqueOrThrow({ where: { id: existing.id }, include });
    });
    return res.json(account);
  }

  async settlement(req: Request, res: Response) {
    const { settledOn, version: expectedVersion } = z.object({
      settledOn: dateOnly.nullable(),
      version,
    }).parse(req.body);

    if (settledOn && settledOn.toISOString().slice(0, 10) > new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Sao_Paulo', dateStyle: 'short',
    }).format(new Date())) {
      throw new AppError('A data da baixa não pode estar no futuro.', 400);
    }

    const where = { id: z.string().parse(req.params.id), client: cashFlowClientScope(req.user!) };
    const account = await prisma.$transaction(async tx => {
      const result = await tx.financialAccount.updateMany({
        where: {
          ...where,
          version: expectedVersion,
          settledOn: settledOn ? null : { not: null },
        },
        data: { settledOn, version: { increment: 1 } },
      });
      const current = await tx.financialAccount.findFirst({ where, include });
      if (!current) throw new AppError('Conta não encontrada', 404);
      if (!result.count) {
        const sameDate = current.settledOn?.getTime() === settledOn?.getTime();
        if (sameDate && current.version === expectedVersion + 1) return current;
        throw new AppError('A conta mudou. Atualize a lista antes de continuar.', 409);
      }

      if (settledOn) {
        await tx.cashFlowMovement.create({
          data: {
            financialAccountId: current.id,
            clientId: current.clientId,
            type: current.type,
            description: current.description,
            amount: current.amount,
            category: current.category,
            date: settledOn,
          },
        });
      } else {
        await tx.cashFlowMovement.delete({ where: { financialAccountId: current.id } });
      }
      return current;
    });

    cache.clear(account.clientId);
    return res.json(account);
  }
}
