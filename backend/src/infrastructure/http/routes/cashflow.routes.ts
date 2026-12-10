import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { CashFlowController } from '../controllers/CashFlowController';
import { authMiddleware, portfolioAdminMiddleware } from '../middlewares/authMiddleware';

const cashflowRoutes = Router();
const cashflowController = new CashFlowController();

cashflowRoutes.use(authMiddleware, subscriptionMiddleware);

cashflowRoutes.get('/', (req, res) => cashflowController.list(req, res));
cashflowRoutes.get('/summary', (req, res) => cashflowController.summary(req, res));
cashflowRoutes.get('/:id', (req, res) => cashflowController.show(req, res));
cashflowRoutes.post('/', portfolioAdminMiddleware, (req, res) => cashflowController.create(req, res));
cashflowRoutes.put('/:id', portfolioAdminMiddleware, (req, res) => cashflowController.update(req, res));
cashflowRoutes.delete('/:id', portfolioAdminMiddleware, (req, res) => cashflowController.delete(req, res));

export { cashflowRoutes };
