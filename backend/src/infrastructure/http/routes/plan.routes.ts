import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { PlanController } from '../controllers/PlanController';
import { authMiddleware, portfolioAdminMiddleware, superAdminMiddleware } from '../middlewares/authMiddleware';

const planRouter = Router();
const planController = new PlanController();

planRouter.use(authMiddleware, subscriptionMiddleware, portfolioAdminMiddleware);

planRouter.get('/', planController.list);
planRouter.get('/:id', planController.show);
planRouter.post('/', superAdminMiddleware, planController.create);
planRouter.put('/:id', superAdminMiddleware, planController.update);
planRouter.delete('/:id', superAdminMiddleware, planController.delete);

export { planRouter };
