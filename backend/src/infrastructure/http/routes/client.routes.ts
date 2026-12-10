import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { ClientController } from '../controllers/ClientController';
import { authMiddleware, adminMiddleware, portfolioAdminMiddleware } from '../middlewares/authMiddleware';

const clientRoutes = Router();
const clientController = new ClientController();

// Todas as rotas de cliente requerem autenticação
clientRoutes.use(authMiddleware, subscriptionMiddleware);

clientRoutes.get('/', (req, res) => clientController.list(req, res));
clientRoutes.get('/my-company', adminMiddleware, (req, res) => clientController.myCompany(req, res));
clientRoutes.put('/my-company', adminMiddleware, (req, res) => clientController.saveMyCompany(req, res));
clientRoutes.get('/:id', (req, res) => clientController.show(req, res));
clientRoutes.post('/', portfolioAdminMiddleware, (req, res) => clientController.create(req, res));
clientRoutes.put('/:id', portfolioAdminMiddleware, (req, res) => clientController.update(req, res));
clientRoutes.delete('/:id', portfolioAdminMiddleware, (req, res) => clientController.delete(req, res));
clientRoutes.patch('/:id/deactivate', portfolioAdminMiddleware, (req, res) => clientController.deactivate(req, res));

export { clientRoutes };
