import { Router } from 'express';
import { getBootstrapConfig } from '../controllers/config.controller.js';
import { authMiddleware } from '../middlewares/auth.js';

const router = Router();

router.use(authMiddleware);
router.get('/bootstrap', getBootstrapConfig);

export default router;
