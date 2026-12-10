import type { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { PrismaClient } from '../../database/prisma/PrismaClient';
import { MercadoPagoConfig, PreApproval } from 'mercadopago';
import { z } from 'zod';
import { subscriptionRequired } from '../middlewares/subscriptionAccess';
import { AppError } from '../middlewares/errorHandler';

const prisma = PrismaClient.getInstance();

const mpConfig = new MercadoPagoConfig({
  accessToken: process.env.MERCADO_PAGO_ACCESS_TOKEN || '',
});

const preApproval = new PreApproval(mpConfig);

async function syncCheckout(id: string, remoteId: string) {
  const remote = await preApproval.get({ id: remoteId });
  if (remote.external_reference !== id || remote.id !== remoteId) return;

  const subscription = await prisma.saasSubscription.findFirst({
    where: { id, mercadopagoId: remoteId },
    include: { checkoutPlan: true },
  });
  if (!subscription) return;

  if (remote.status === 'cancelled') {
    await prisma.saasSubscription.updateMany({
      where: { id, mercadopagoId: remoteId },
      data: {
        checkoutPlanId: null, mercadopagoId: null,
        ...(subscription.status === 'ACTIVE' ? { status: 'CANCELED' } : {}),
      },
    });
    return;
  }
  if (remote.status !== 'authorized') return;

  const nextPayment = remote.next_payment_date ? new Date(remote.next_payment_date) : null;
  if (subscription.checkoutPlan) {
    const now = new Date();
    await prisma.$transaction(async tx => {
      const result = await tx.saasSubscription.updateMany({
        where: { id, mercadopagoId: remoteId, checkoutPlanId: subscription.checkoutPlanId },
        data: {
          checkoutPlanId: null, planId: subscription.checkoutPlan!.id, status: 'ACTIVE',
          currentPeriodStart: now,
          currentPeriodEnd: nextPayment && nextPayment > now
            ? nextPayment : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        },
      });
      if (result.count) {
        await tx.payment.create({
          data: {
            subscriptionId: id, amount: subscription.checkoutPlan!.price,
            dueDate: nextPayment ?? now, status: 'PENDING', mercadopagoId: remoteId,
          },
        });
      }
    });
  } else if (subscription.status === 'ACTIVE' && nextPayment && nextPayment > subscription.currentPeriodEnd) {
    await prisma.saasSubscription.updateMany({
      where: { id, mercadopagoId: remoteId, status: 'ACTIVE', currentPeriodEnd: { lt: nextPayment } },
      data: { currentPeriodEnd: nextPayment },
    });
  }
}

export class SaasController {
  async listPlans(_req: Request, res: Response) {
    const plans = await prisma.saasPlan.findMany({
      where: { active: true },
      orderBy: { price: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        price: true,
        maxClients: true,
        description: true,
        features: true,
      },
    });

    return res.json(plans);
  }

  async mySubscription(req: Request, res: Response) {
    const user = req.user!;
    const findSubscription = () => prisma.saasSubscription.findUnique({
      where: { userId: user.id },
      include: { plan: true, payments: { orderBy: { dueDate: 'desc' }, take: 12 } },
    });

    let subscription = await findSubscription();
    if (subscription?.mercadopagoId && (subscription.checkoutPlanId || subscriptionRequired(user))) {
      try {
        await syncCheckout(subscription.id, subscription.mercadopagoId);
        subscription = await findSubscription();
      } catch {
        // A indisponibilidade do provedor não esconde o estado local da assinatura.
      }
    }

    return res.json(subscription && {
      ...subscription,
      requiresSubscription: subscriptionRequired({ ...user, subscription: { ...subscription, plan: subscription.plan } }),
    });
  }

  async subscribe(req: Request, res: Response) {
    const { planId } = z.object({ planId: z.string().min(1) }).parse(req.body);
    const user = req.user!;
    if (!process.env.MERCADO_PAGO_ACCESS_TOKEN) {
      throw new AppError('Contratação temporariamente indisponível', 503);
    }

    const checkout = await prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${user.id} FOR UPDATE`;
      const plan = await tx.saasPlan.findFirst({ where: { id: planId, active: true } });
      if (!plan) throw new AppError('Plano não encontrado ou inativo', 404);
      if (plan.maxClients > 0 && await tx.client.count({ where: { responsibleId: user.id, isOwnCompany: false } }) > plan.maxClients) {
        throw new AppError('Escolha um plano que comporte os clientes já cadastrados no seu espaço', 409);
      }

      const existing = await tx.saasSubscription.findUnique({ where: { userId: user.id } });
      if (existing?.status === 'ACTIVE' && existing.currentPeriodEnd > new Date()) {
        throw new AppError('Você já possui uma assinatura ativa', 409);
      }
      if (existing?.status === 'ACTIVE' && existing.mercadopagoId && !existing.checkoutPlanId) {
        const remote = await preApproval.get({ id: existing.mercadopagoId });
        if (remote.status === 'authorized') {
          return { confirmed: true, id: existing.id, remoteId: existing.mercadopagoId };
        }
      }
      if (existing?.checkoutPlanId && existing.mercadopagoId) {
        const pending = await preApproval.get({ id: existing.mercadopagoId });
        if (pending.status === 'authorized') return { confirmed: true, id: existing.id, remoteId: existing.mercadopagoId };
        if (pending.status === 'pending') {
          if (existing.checkoutPlanId === planId && pending.init_point) {
            return { url: pending.init_point };
          }
          await preApproval.update({ id: existing.mercadopagoId, body: { status: 'cancelled' } });
        }
      }

      const subscription = existing ?? await tx.saasSubscription.create({
        data: { userId: user.id, planId, status: 'EXPIRED', currentPeriodEnd: new Date() },
      });
      const remote = await preApproval.create({
        body: {
          reason: `Orostec Capital - ${plan.name}`,
          external_reference: subscription.id,
          payer_email: user.email,
          auto_recurring: {
            frequency: 1, frequency_type: 'months',
            transaction_amount: Number(plan.price), currency_id: 'BRL',
          },
          back_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/dashboard/subscription`,
          status: 'pending',
        },
      });
      if (!remote.id || !remote.init_point) throw new AppError('Checkout indisponível no momento', 502);

      await tx.saasSubscription.update({
        where: { id: subscription.id },
        data: { checkoutPlanId: planId, mercadopagoId: remote.id },
      });
      return { url: remote.init_point };
    }, { timeout: 20000 });

    if (checkout.confirmed && checkout.id && checkout.remoteId) {
      await syncCheckout(checkout.id, checkout.remoteId);
      const current = await prisma.saasSubscription.findUnique({ where: { userId: user.id } });
      if (!current || current.status !== 'ACTIVE' || current.currentPeriodEnd <= new Date()) {
        throw new AppError('Sua assinatura precisa ser regularizada no Mercado Pago', 409);
      }
      return res.json({ confirmed: true });
    }
    return res.status(201).json({ mercadopagoUrl: checkout.url });
  }

  async cancelSubscription(req: Request, res: Response) {
    const sub = await prisma.saasSubscription.findUnique({
      where: { userId: req.user!.id },
    });

    if (!sub) {
      throw new AppError('Assinatura não encontrada', 404);
    }

    // Cancel at Mercado Pago
    if (sub.mercadopagoId) {
      try {
        await preApproval.update({
          id: sub.mercadopagoId,
          body: { status: 'cancelled' },
        });
      } catch {
        // MP error - continue with local cancellation
      }
    }

    await prisma.saasSubscription.update({
      where: { id: sub.id },
      data: {
        status: 'CANCELED',
        cancelAtPeriodEnd: true,
      },
    });

    return res.json({ message: 'Assinatura cancelada com sucesso' });
  }

  async webhook(req: Request, res: Response) {
    const { action, data } = req.body;

    if (req.body.type === 'subscription_preapproval') {
      const remoteId = typeof data?.id === 'string' ? data.id : '';
      const subscription = remoteId && await prisma.saasSubscription.findFirst({
        where: { mercadopagoId: remoteId }, select: { id: true },
      });
      if (subscription) await syncCheckout(subscription.id, remoteId);
      return res.sendStatus(200);
    }

    if (action === 'payment.created' || action === 'payment.updated') {
      const paymentId = data?.id;

      if (!paymentId) {
        return res.status(400).json({ message: 'Dados inválidos' });
      }

      try {
        const mpPayment = await preApproval.get({ id: paymentId });

        const subscriptionId = mpPayment.external_reference;

        if (!subscriptionId) {
          return res.status(400).json({ message: 'Referência externa não encontrada' });
        }

        const status = mpPayment.status;

        if (status === 'authorized' || status === 'pending') {
          await prisma.payment.updateMany({
            where: {
              subscriptionId,
              mercadopagoId: paymentId,
            },
            data: { status: 'PAID', paidAt: new Date() },
          });
        } else if (status === 'cancelled') {
          await prisma.payment.updateMany({
            where: {
              subscriptionId,
              mercadopagoId: paymentId,
            },
            data: { status: 'CANCELED' },
          });
        }
      } catch {
        return res.status(500).json({ message: 'Erro ao processar webhook' });
      }
    }

    return res.status(200).json({ message: 'OK' });
  }

  async payments(req: Request, res: Response) {
    const sub = await prisma.saasSubscription.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    });

    if (!sub) {
      return res.json([]);
    }

    const payments = await prisma.payment.findMany({
      where: { subscriptionId: sub.id },
      orderBy: { dueDate: 'desc' },
    });

    return res.json(payments);
  }

  // ============================================
  // ADMIN ENDPOINTS
  // ============================================

  async adminListPlans(req: Request, res: Response) {
    const { includeInactive } = req.query;

    const where: any = {};
    if (includeInactive !== 'true') {
      where.active = true;
    }

    const plans = await prisma.saasPlan.findMany({
      where,
      orderBy: { price: 'asc' },
    });

    return res.json(plans);
  }

  async adminCreatePlan(req: Request, res: Response) {
    const schema = z.object({
      name: z.string().trim().min(1),
      price: z.number().positive().max(99999999.99),
      maxClients: z.number().int().nonnegative().max(2147483647).default(5),
      description: z.string().optional(),
      features: z.array(z.string()).default([]),
      mercadopagoPlanId: z.string().optional(),
    });

    const data = schema.parse(req.body);

    const plan = await prisma.saasPlan.create({
      data: {
        ...data,
        active: true,
      },
    });

    return res.status(201).json(plan);
  }

  async adminUpdatePlan(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const schema = z.object({
      name: z.string().trim().min(1).optional(),
      price: z.number().positive().max(99999999.99).optional(),
      maxClients: z.number().int().nonnegative().max(2147483647).optional(),
      description: z.string().optional(),
      features: z.array(z.string()).optional(),
      active: z.boolean().optional(),
      mercadopagoPlanId: z.string().optional().nullable(),
    });

    const data = schema.parse(req.body);

    const existing = await prisma.saasPlan.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError('Plano não encontrado', 404);
    }

    if (existing.code === 'basic' && data.active === false) {
      throw new AppError('O plano Basic precisa estar ativo para liberar o teste grátis', 409);
    }

    const plan = await prisma.saasPlan.update({
      where: { id },
      data,
    });

    return res.json(plan);
  }

  async adminDeletePlan(req: Request, res: Response) {
    const id = z.string().parse(req.params.id);

    const existing = await prisma.saasPlan.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new AppError('Plano não encontrado', 404);
    }

    if (existing.code === 'basic') {
      throw new AppError('O plano Basic precisa estar ativo para liberar o teste grátis', 409);
    }
    await prisma.saasPlan.update({
      where: { id },
      data: { active: false },
    });

    return res.json({ message: 'Plano desativado com sucesso' });
  }

  async adminListPayments(req: Request, res: Response) {
    const { status, startDate, endDate } = req.query as Record<string, string | undefined>;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    if (startDate || endDate) {
      where.dueDate = {};
      if (startDate) where.dueDate.gte = new Date(startDate);
      if (endDate) where.dueDate.lte = new Date(endDate);
    }

    const payments = await prisma.payment.findMany({
      where,
      include: {
        subscription: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
            plan: {
              select: { id: true, name: true },
            },
          },
        },
      },
      orderBy: { dueDate: 'desc' },
      take: 200,
    });

    return res.json(payments);
  }

  async adminListSubscriptions(req: Request, res: Response) {
    const { status } = req.query as Record<string, string | undefined>;

    const where: any = {};

    if (status) {
      where.status = status;
    }

    const subscriptions = await prisma.saasSubscription.findMany({
      where,
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
        plan: {
          select: { id: true, name: true, price: true },
        },
        payments: {
          orderBy: { dueDate: 'desc' },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(subscriptions);
  }

  async adminListUsers(req: Request, res: Response) {
    const { search, hasSubscription } = req.query as Record<string, string | undefined>;

    const where: Prisma.UserWhereInput = { role: { in: ['ADMIN', 'SUPER_ADMIN'] } };

    if (hasSubscription === 'true') {
      where.subscription = { isNot: null };
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true, name: true, email: true, role: true, active: true, createdAt: true,
        subscription: {
          select: {
            id: true, status: true, trialEndsAt: true, currentPeriodEnd: true,
            plan: {
              select: { id: true, name: true, price: true },
            },
          },
        },
        _count: {
          select: { clients: { where: { isOwnCompany: false } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json(users);
  }

  async adminUserPayments(req: Request, res: Response) {
    const userId = z.string().parse(req.params.userId);

    const user = await prisma.user.findFirst({
      where: { id: userId, role: { in: ['ADMIN', 'SUPER_ADMIN'] } },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      throw new AppError('Usuário não encontrado', 404);
    }

    const subscription = await prisma.saasSubscription.findUnique({
      where: { userId },
      include: { plan: { select: { id: true, name: true, price: true } } },
    });

    if (!subscription) {
      return res.json({ user, payments: [] });
    }

    const payments = await prisma.payment.findMany({
      where: { subscriptionId: subscription.id },
      orderBy: { dueDate: 'desc' },
    });

    return res.json({
      user,
      subscription: {
        id: subscription.id,
        status: subscription.status,
        plan: subscription.plan,
      },
      payments,
    });
  }

  async adminDashboard(req: Request, res: Response) {
    const [
      totalUsers,
      totalSubscriptions,
      activeSubscriptions,
      totalClients,
      totalPayments,
      revenue,
      recentPayments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.saasSubscription.count(),
      prisma.saasSubscription.count({ where: { status: 'ACTIVE' } }),
      prisma.client.count({ where: { isOwnCompany: false } }),
      prisma.payment.count(),
      prisma.payment.aggregate({
        where: { status: 'PAID' },
        _sum: { amount: true },
      }),
      prisma.payment.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          subscription: {
            include: {
              user: { select: { name: true, email: true } },
              plan: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    return res.json({
      totalUsers,
      totalSubscriptions,
      activeSubscriptions,
      totalClients,
      totalPayments,
      totalRevenue: revenue._sum.amount || 0,
      recentPayments,
    });
  }
}
