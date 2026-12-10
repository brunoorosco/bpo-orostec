import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { authMiddleware, adminMiddleware, superAdminMiddleware } from '../middlewares/authMiddleware';
import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';

function userManagementRoutes(controller: UserController) {
  const router = Router();
  router.get('/', (req, res) => controller.list(req, res));
  router.get('/:id', (req, res) => controller.show(req, res));
  router.post('/', (req, res) => controller.create(req, res));
  router.put('/:id', (req, res) => controller.update(req, res));
  router.delete('/:id', (req, res) => controller.delete(req, res));
  return router;
}

const userRouter = Router();
userRouter.use(authMiddleware);
userRouter.use('/platform', superAdminMiddleware, userManagementRoutes(new UserController(true)));
userRouter.use(subscriptionMiddleware, adminMiddleware, userManagementRoutes(new UserController()));

export { userRouter };
