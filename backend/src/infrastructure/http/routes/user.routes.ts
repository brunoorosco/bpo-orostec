import { subscriptionMiddleware } from '../middlewares/subscriptionAccess';
import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { authMiddleware, adminMiddleware } from '../middlewares/authMiddleware';

const userRouter = Router();
const userController = new UserController();

userRouter.use(authMiddleware, subscriptionMiddleware, adminMiddleware);
userRouter.get('/', userController.list);
userRouter.get('/:id', userController.show);
userRouter.post('/', userController.create);
userRouter.put('/:id', userController.update);
userRouter.delete('/:id', userController.delete);

export { userRouter };
