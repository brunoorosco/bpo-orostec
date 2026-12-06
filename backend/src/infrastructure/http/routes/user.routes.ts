import { Router } from 'express';
import { UserController } from '../controllers/UserController';
import { authMiddleware, superAdminMiddleware, adminMiddleware } from '../middlewares/authMiddleware';

const userRouter = Router();
const userController = new UserController();

// Todas as rotas requerem autenticação
userRouter.use(authMiddleware);

// GETs podem ser admin (precisam ver usuários em clientes) — porém a listagem completa só super admin
userRouter.get('/', superAdminMiddleware, userController.list);
userRouter.get('/:id', adminMiddleware, userController.show);

// Escrita: apenas super admin
userRouter.post('/', superAdminMiddleware, userController.create);
userRouter.put('/:id', superAdminMiddleware, userController.update);
userRouter.delete('/:id', superAdminMiddleware, userController.delete);

export { userRouter };
