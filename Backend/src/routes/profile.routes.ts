import { Router } from 'express';
import { getProfile, putProfile } from '../controllers/profile.controller.js';
import { authMiddleware } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { updateProfileBodySchema } from '../validators/profile.validator.js';

const router = Router();

router.use(authMiddleware);
router.get('/', getProfile);
router.put('/', validate({ body: updateProfileBodySchema }), putProfile);

export default router;
