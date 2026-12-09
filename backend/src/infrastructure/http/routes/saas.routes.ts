import { Router } from 'express';
import { SaasController } from '../controllers/SaasController';
import { authMiddleware, adminMiddleware, superAdminMiddleware } from '../middlewares/authMiddleware';

const saasRoutes = Router();
const saasController = new SaasController();

// Public routes
saasRoutes.get(['/public/plans', '/plans'], (req, res) => saasController.listPlans(req, res));
saasRoutes.post('/webhook', (req, res) => saasController.webhook(req, res));

// Authenticated user routes
saasRoutes.get('/subscription', authMiddleware, (req, res) => saasController.mySubscription(req, res));
saasRoutes.post('/subscribe', authMiddleware, adminMiddleware, (req, res) => saasController.subscribe(req, res));
saasRoutes.post('/cancel', authMiddleware, (req, res) => saasController.cancelSubscription(req, res));
saasRoutes.get('/payments', authMiddleware, (req, res) => saasController.payments(req, res));

// Administração global da plataforma
saasRoutes.get('/admin/plans', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminListPlans(req, res));
saasRoutes.post('/admin/plans', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminCreatePlan(req, res));
saasRoutes.put('/admin/plans/:id', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminUpdatePlan(req, res));
saasRoutes.delete('/admin/plans/:id', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminDeletePlan(req, res));
saasRoutes.get('/admin/payments', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminListPayments(req, res));
saasRoutes.get('/admin/subscriptions', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminListSubscriptions(req, res));
saasRoutes.get('/admin/users', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminListUsers(req, res));
saasRoutes.get('/admin/users/:userId/payments', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminUserPayments(req, res));
saasRoutes.get('/admin/dashboard', authMiddleware, superAdminMiddleware, (req, res) => saasController.adminDashboard(req, res));

export { saasRoutes };
