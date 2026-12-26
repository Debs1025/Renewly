import { Router } from 'express';
import { apiRateLimiter } from '../middlewares/rateLimit.js';
import configRoutes from './config.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import deviceRoutes from './device.routes.js';
import healthRoutes from './health.routes.js';
import jobsRoutes from './jobs.routes.js';
import paymentSourceRoutes from './paymentSource.routes.js';
import profileRoutes from './profile.routes.js';
import simCardRoutes from './simCard.routes.js';
import subscriptionRoutes from './subscription.routes.js';

const router = Router();

// Jobs have their own dedicated rate limiter + cron secret auth.
router.use('/jobs', jobsRoutes);

// Public health and user-facing API routes share the standard API rate limiter.
router.use(apiRateLimiter);
router.use('/health', healthRoutes);
router.use('/config', configRoutes);
router.use('/profile', profileRoutes);
router.use('/devices', deviceRoutes);
router.use('/payment-sources', paymentSourceRoutes);
router.use('/sim-cards', simCardRoutes);
router.use('/subscriptions', subscriptionRoutes);
router.use('/dashboard', dashboardRoutes);

export default router;
