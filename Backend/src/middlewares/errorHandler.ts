import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../config/logger.js';

export interface ErrorDetail {
  path?: string;
  message: string;
}

export interface ErrorEnvelope {
  error: {
    code: string;
    message: string;
    details: ErrorDetail[];
    requestId: string;
  };
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details: ErrorDetail[];

  constructor(statusCode: number, code: string, message: string, details: ErrorDetail[] = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message: string, details: ErrorDetail[] = [], code = 'BAD_REQUEST') =>
  new AppError(400, code, message, details);

export const unauthorized = (message = 'Authentication required', code = 'UNAUTHORIZED') =>
  new AppError(401, code, message);

export const forbidden = (message = 'Access denied', code = 'FORBIDDEN') =>
  new AppError(403, code, message);

export const notFound = (message = 'Resource not found', code = 'NOT_FOUND') =>
  new AppError(404, code, message);

export const conflict = (message = 'Resource already exists', code = 'CONFLICT') =>
  new AppError(409, code, message);

export const serviceUnavailable = (
  message = 'Service temporarily unavailable',
  code = 'SERVICE_UNAVAILABLE',
) => new AppError(503, code, message);

interface PostgrestLikeError {
  code?: string;
  message?: string;
}

function isPostgrestLikeError(err: unknown): err is PostgrestLikeError {
  return typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string';
}

function mapDatabaseError(err: PostgrestLikeError): AppError | null {
  switch (err.code) {
    case 'P0002':
    case 'PGRST116':
      return notFound('Requested record was not found');
    case '22023':
    case '22P02':
      return badRequest('Invalid parameter or state transition', [], 'INVALID_INPUT');
    case '23503':
      return badRequest('Referenced record does not exist', [], 'INVALID_REFERENCE');
    case '23505':
      return conflict('A record with these unique fields already exists', 'DUPLICATE_RECORD');
    case '23514':
      return badRequest('Request violates data validation rules', [], 'CONSTRAINT_VIOLATION');
    case '42501':
      return forbidden('Insufficient permissions for this action');
    default:
      return null;
  }
}

export function buildErrorEnvelope(
  code: string,
  message: string,
  requestId: string,
  details: ErrorDetail[] = [],
): ErrorEnvelope {
  return {
    error: {
      code,
      message,
      details,
      requestId,
    },
  };
}

/**
 * Terminal Express 5 404 handler (avoids legacy Express 4 '*' wildcard routes).
 */
export function notFoundHandler(req: Request, res: Response): void {
  const envelope = buildErrorEnvelope(
    'ROUTE_NOT_FOUND',
    `No route matches ${req.method} ${req.path}`,
    req.requestId ?? 'unknown',
  );
  res.status(404).json(envelope);
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId ?? 'unknown';

  if (err instanceof AppError) {
    res
      .status(err.statusCode)
      .json(buildErrorEnvelope(err.code, err.message, requestId, err.details));
    return;
  }

  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    res
      .status(400)
      .json(buildErrorEnvelope('VALIDATION_ERROR', 'Request validation failed', requestId, details));
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && err.status === 400) {
    res
      .status(400)
      .json(buildErrorEnvelope('INVALID_JSON', 'Malformed JSON request body', requestId));
    return;
  }

  if (isPostgrestLikeError(err)) {
    const mapped = mapDatabaseError(err);
    if (mapped) {
      res
        .status(mapped.statusCode)
        .json(buildErrorEnvelope(mapped.code, mapped.message, requestId, mapped.details));
      return;
    }
  }

  logger.error({ err, requestId, path: req.path, method: req.method }, 'Unhandled server error');

  res
    .status(500)
    .json(buildErrorEnvelope('INTERNAL_SERVER_ERROR', 'An unexpected error occurred', requestId));
}
