import { Router } from 'express';
import { FinancialAccountController } from '../controllers/FinancialAccountController';
import { adminMiddleware, authMiddleware } from '../middlewares/authMiddleware';
import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';

const financialAccountRoutes = Router();
const controller = new FinancialAccountController();

financialAccountRoutes.use(authMiddleware, subscriptionMiddleware);
financialAccountRoutes.get('/', (req, res) => controller.list(req, res));
financialAccountRoutes.post('/', adminMiddleware, (req, res) => controller.create(req, res));
financialAccountRoutes.put('/:id', adminMiddleware, (req, res) => controller.update(req, res));
financialAccountRoutes.put('/:id/settlement', adminMiddleware, (req, res) => controller.settlement(req, res));

export { financialAccountRoutes };
