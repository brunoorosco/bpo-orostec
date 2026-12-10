import type { Request, Response, NextFunction } from 'express';

export function subscriptionRequired(user: NonNullable<Request['user']>) {
  const workspace = user.role === 'USER' ? user.workspaceOwner : user;
  if (!workspace?.selfRegistered || workspace.role !== 'ADMIN') return false;
  const subscription = workspace.subscription;
  const now = Date.now();
  if (subscription?.status === 'TRIALING') {
    return !subscription.trialEndsAt || subscription.trialEndsAt.getTime() <= now;
  }
  return subscription?.status !== 'ACTIVE' || subscription.currentPeriodEnd.getTime() <= now;
}

export function subscriptionMiddleware(req: Request, res: Response, next: NextFunction) {
  if (subscriptionRequired(req.user!)) {
    if (req.user!.role === 'USER') {
      return res.status(403).json({ message: 'A assinatura da carteira está inativa.' });
    }
    return res.status(402).json({
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'Contrate um plano para continuar usando o BPO.',
    });
  }
  next();
}
