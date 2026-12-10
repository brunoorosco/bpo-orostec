import { StatementController } from '../controllers/StatementController';
import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { ReconciliationController } from '../controllers/ReconciliationController';
import { authMiddleware, portfolioAdminMiddleware } from '../middlewares/authMiddleware';

const reconciliationRoutes = Router();
const reconciliationController = new ReconciliationController();
const statements = new StatementController();

reconciliationRoutes.use(authMiddleware, subscriptionMiddleware);

reconciliationRoutes.get('/', (req, res) => reconciliationController.list(req, res));
reconciliationRoutes.get('/:id', (req, res) => reconciliationController.show(req, res));
reconciliationRoutes.post('/', portfolioAdminMiddleware, (req, res) => reconciliationController.create(req, res));
reconciliationRoutes.put('/:id', portfolioAdminMiddleware, (req, res) => reconciliationController.update(req, res));
reconciliationRoutes.delete('/:id', portfolioAdminMiddleware, (req, res) => reconciliationController.delete(req, res));

reconciliationRoutes.post('/:id/statement/preview', portfolioAdminMiddleware, (req, res) => statements.preview(req, res));
reconciliationRoutes.post('/:id/statement', portfolioAdminMiddleware, (req, res) => statements.import(req, res));
reconciliationRoutes.get('/:id/transactions/:transactionId/suggestions', portfolioAdminMiddleware, (req, res) => statements.suggestions(req, res));
reconciliationRoutes.put('/:id/transactions/:transactionId/link', portfolioAdminMiddleware, (req, res) => statements.link(req, res));

export { reconciliationRoutes };
