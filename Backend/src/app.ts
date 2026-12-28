import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import * as helmetModule from 'helmet';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { AppError, errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { requestIdMiddleware } from './middlewares/requestId.js';
import apiV1Routes from './routes/index.js';

type HelmetFactory = () => RequestHandler;

// Safely resolve helmet() across ESM/CJS builds regardless of helmet@8's .d.cts typings.
function createHelmetMiddleware(): RequestHandler {
  const mod = helmetModule as unknown as {
    default?: HelmetFactory | { default?: HelmetFactory };
  };
  if (typeof mod.default === 'function') {
    return mod.default();
  }
  if (typeof mod.default?.default === 'function') {
    return mod.default.default();
  }
  return (helmetModule as unknown as HelmetFactory)();
}

export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY) {
    app.set('trust proxy', 1);
  }

  app.use(requestIdMiddleware);
  app.use(createHelmetMiddleware());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser clients (native mobile apps, curl, Supabase pg_net) with no Origin header.
        if (!origin) {
          callback(null, true);
          return;
        }
        if (env.CORS_ALLOWED_ORIGINS.includes('*') || env.CORS_ALLOWED_ORIGINS.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new AppError(403, 'CORS_ORIGIN_DENIED', 'Origin is not allowed by CORS policy'));
      },
      credentials: false,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id', 'x-cron-secret'],
    }),
  );

  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => req.requestId,
      customLogLevel: (_req, res, err) => {
        if (err || res.statusCode >= 500) {
          return 'error';
        }
        if (res.statusCode >= 400) {
          return 'warn';
        }
        return 'info';
      },
    }),
  );

  app.use(express.json({ limit: '100kb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      data: {
        service: 'renewly-api',
        status: 'ok',
        health: '/api/v1/health',
      },
    });
  });

  app.use('/api/v1', apiV1Routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
