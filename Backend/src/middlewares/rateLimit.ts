import type { Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { buildErrorEnvelope } from './errorHandler.js';

function createRateLimiter(windowMs: number, max: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      res
        .status(429)
        .json(buildErrorEnvelope('RATE_LIMIT_EXCEEDED', message, req.requestId ?? 'unknown'));
    },
  });
}

export const apiRateLimiter = createRateLimiter(
  env.RATE_LIMIT_WINDOW_MS,
  env.RATE_LIMIT_MAX_REQUESTS,
  'Too many requests. Please slow down and try again shortly.',
);

export const jobRateLimiter = createRateLimiter(
  env.JOB_RATE_LIMIT_WINDOW_MS,
  env.JOB_RATE_LIMIT_MAX_REQUESTS,
  'Job endpoint rate limit exceeded.',
);
