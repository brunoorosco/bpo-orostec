import type { Request, Response, NextFunction } from 'express';

export function subscriptionRequired(user: NonNullable<Request['user']>) {
  if (!user.selfRegistered || user.role !== 'ADMIN') return false;
  const subscription = user.subscription;
  const now = Date.now();
  if (subscription?.status === 'TRIALING') {
    return !subscription.trialEndsAt || subscription.trialEndsAt.getTime() <= now;
  }
  return subscription?.status !== 'ACTIVE' || subscription.currentPeriodEnd.getTime() <= now;
}

export function subscriptionMiddleware(req: Request, res: Response, next: NextFunction) {
  if (subscriptionRequired(req.user!)) {
    return res.status(402).json({
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'Contrate um plano para continuar usando o BPO.',
    });
  }
  next();
}
