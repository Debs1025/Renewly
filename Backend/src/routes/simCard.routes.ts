import { Router } from 'express';
import {
  getSimCardById,
  getSimCards,
  patchSimCard,
  postSimCard,
  removeSimCard,
} from '../controllers/simCard.controller.js';
import { authMiddleware } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import { createSimCardBodySchema, updateSimCardBodySchema } from '../validators/simCard.validator.js';

const router = Router();

router.use(authMiddleware);
router.get('/', getSimCards);
router.get('/:id', validate({ params: idParamSchema }), getSimCardById);
router.post('/', validate({ body: createSimCardBodySchema }), postSimCard);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateSimCardBodySchema }),
  patchSimCard,
);
router.delete('/:id', validate({ params: idParamSchema }), removeSimCard);

export default router;
