import pino from 'pino';
import { env } from './env.js';

// Redact credentials, tokens, and PII field
const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers["x-cron-secret"]',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.authorization',
  '*.x-cron-secret',
  '*.expo_push_token',
  '*.expoPushToken',
  '*.password',
  '*.token',
  '*.masked_number',
  '*.last_four',
  '*.email',
];

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: REDACT_PATHS,
    censor: '[REDACTED]',
  },
  ...(env.NODE_ENV === 'development' && !process.env['VERCEL']
    ? {
        transport: {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        },
      }
    : {}),
});
