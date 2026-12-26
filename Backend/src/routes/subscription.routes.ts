import { Router } from 'express';
import {
  getSubscription,
  getSubscriptions,
  patchSubscription,
  postCancelSubscription,
  postMarkSubscriptionPaid,
  postSubscription,
  removeSubscription,
} from '../controllers/subscription.controller.js';
import { authMiddleware } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { idParamSchema } from '../validators/common.validator.js';
import {
  cancelSubscriptionBodySchema,
  createSubscriptionBodySchema,
  listSubscriptionsQuerySchema,
  markPaidBodySchema,
  updateSubscriptionBodySchema,
} from '../validators/subscription.validator.js';

const router = Router();

router.use(authMiddleware);
router.get('/', validate({ query: listSubscriptionsQuerySchema }), getSubscriptions);
router.get('/:id', validate({ params: idParamSchema }), getSubscription);
router.post('/', validate({ body: createSubscriptionBodySchema }), postSubscription);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateSubscriptionBodySchema }),
  patchSubscription,
);
router.delete('/:id', validate({ params: idParamSchema }), removeSubscription);
router.post(
  '/:id/mark-paid',
  validate({ params: idParamSchema, body: markPaidBodySchema }),
  postMarkSubscriptionPaid,
);
router.post(
  '/:id/cancel',
  validate({ params: idParamSchema, body: cancelSubscriptionBodySchema }),
  postCancelSubscription,
);

export default router;
