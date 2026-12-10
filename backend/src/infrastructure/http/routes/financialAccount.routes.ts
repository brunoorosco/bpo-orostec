import { Router } from 'express';
import { FinancialAccountController } from '../controllers/FinancialAccountController';
import { portfolioAdminMiddleware, authMiddleware } from '../middlewares/authMiddleware';
import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';

const financialAccountRoutes = Router();
const controller = new FinancialAccountController();

financialAccountRoutes.use(authMiddleware, subscriptionMiddleware);
financialAccountRoutes.get('/', (req, res) => controller.list(req, res));
financialAccountRoutes.post('/', portfolioAdminMiddleware, (req, res) => controller.create(req, res));
financialAccountRoutes.put('/:id', portfolioAdminMiddleware, (req, res) => controller.update(req, res));
financialAccountRoutes.put('/:id/settlement', portfolioAdminMiddleware, (req, res) => controller.settlement(req, res));

export { financialAccountRoutes };
