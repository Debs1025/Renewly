import { createHash, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { unauthorized } from './errorHandler.js';

function sha256Digest(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/**
 * Verifies x-cron-secret using timingSafeEqual over fixed-length SHA-256 digests
 * to eliminate both timing leaks and secret length inference.
 */
export function cronAuthMiddleware(req: Request, _res: Response, next: NextFunction): void {
  const provided = req.header('x-cron-secret');
  if (!provided) {
    throw unauthorized('Missing cron secret header', 'INVALID_CRON_SECRET');
  }

  const providedDigest = sha256Digest(provided);
  const expectedDigest = sha256Digest(env.CRON_SECRET);

  if (!timingSafeEqual(providedDigest, expectedDigest)) {
    throw unauthorized('Invalid cron secret', 'INVALID_CRON_SECRET');
  }

  next();
}
