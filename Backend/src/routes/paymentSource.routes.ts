import { Router } from 'express';
import {
  getPaymentSources,
  patchPaymentSource,
  postPaymentSource,
  removePaymentSource,
} from '../controllers/paymentSource.controller.js';
import { authMiddleware } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  createPaymentSourceBodySchema,
  updatePaymentSourceBodySchema,
} from '../validators/paymentSource.validator.js';

const router = Router();

router.use(authMiddleware);
router.get('/', getPaymentSources);
router.post('/', validate({ body: createPaymentSourceBodySchema }), postPaymentSource);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updatePaymentSourceBodySchema }),
  patchPaymentSource,
);
router.delete('/:id', validate({ params: idParamSchema }), removePaymentSource);

export default router;
