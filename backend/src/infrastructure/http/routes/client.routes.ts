import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { ClientController } from '../controllers/ClientController';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware';

const clientRoutes = Router();
const clientController = new ClientController();

// Todas as rotas de cliente requerem autenticação
clientRoutes.use(authMiddleware, subscriptionMiddleware);

clientRoutes.get('/', (req, res) => clientController.list(req, res));
clientRoutes.get('/my-company', adminMiddleware, (req, res) => clientController.myCompany(req, res));
clientRoutes.put('/my-company', adminMiddleware, (req, res) => clientController.saveMyCompany(req, res));
clientRoutes.get('/:id', (req, res) => clientController.show(req, res));
clientRoutes.post('/', adminMiddleware, (req, res) => clientController.create(req, res));
clientRoutes.put('/:id', adminMiddleware, (req, res) => clientController.update(req, res));
clientRoutes.delete('/:id', adminMiddleware, (req, res) => clientController.delete(req, res));
clientRoutes.patch('/:id/deactivate', adminMiddleware, (req, res) => clientController.deactivate(req, res));

export { clientRoutes };
