import { Router } from 'express';
import {
  postCheckPushReceipts,
  postDispatchNotifications,
  postRefreshExchangeRates,
} from '../controllers/jobs.controller.js';
import { cronAuthMiddleware } from '../middlewares/cronAuth.js';
import { jobRateLimiter } from '../middlewares/rateLimit.js';

const router = Router();

router.use(jobRateLimiter);
router.use(cronAuthMiddleware);

router.post('/refresh-exchange-rates', postRefreshExchangeRates);
router.post('/dispatch-notifications', postDispatchNotifications);
router.post('/check-push-receipts', postCheckPushReceipts);

export default router;
