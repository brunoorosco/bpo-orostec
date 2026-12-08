import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { ReconciliationController } from '../controllers/ReconciliationController';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware';

const reconciliationRoutes = Router();
const reconciliationController = new ReconciliationController();

reconciliationRoutes.use(authMiddleware, subscriptionMiddleware);

reconciliationRoutes.get('/', (req, res) => reconciliationController.list(req, res));
reconciliationRoutes.get('/:id', (req, res) => reconciliationController.show(req, res));
reconciliationRoutes.post('/', adminMiddleware, (req, res) => reconciliationController.create(req, res));
reconciliationRoutes.put('/:id', adminMiddleware, (req, res) => reconciliationController.update(req, res));
reconciliationRoutes.delete('/:id', adminMiddleware, (req, res) => reconciliationController.delete(req, res));

export { reconciliationRoutes };
