import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../../database/prisma/PrismaClient';
import { AppError } from '../middlewares/errorHandler';

const planInput = z.object({
  name: z.string().trim().min(1),
  price: z.number().positive().max(99999999.99),
  description: z.string().trim().optional(),
  features: z.array(z.string().trim().min(1)).default([]),
  active: z.boolean().default(true),
});

function handleMissingPlan(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
    throw new AppError('Plano não encontrado', 404);
  }
  throw error;
}

export class PlanController {
  async list(req: Request, res: Response) {
    const plans = await prisma.plan.findMany({ orderBy: { price: 'asc' } });
    return res.json(plans);
  }

  async show(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    const plan = await prisma.plan.findUnique({ where: { id } });
    if (!plan) throw new AppError('Plano não encontrado', 404);
    return res.json(plan);
  }

  async create(req: Request, res: Response) {
    const data = planInput.parse(req.body);
    const plan = await prisma.plan.create({ data });
    return res.status(201).json(plan);
  }

  async update(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    const data = planInput.partial().parse(req.body);
    const plan = await prisma.plan.update({ where: { id }, data }).catch(handleMissingPlan);
    return res.json(plan);
  }

  async delete(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);
    await prisma.plan.delete({ where: { id } }).catch(handleMissingPlan);
    return res.status(204).send();
  }
}
