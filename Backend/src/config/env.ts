import 'dotenv/config';
import { z } from 'zod';

const booleanStringSchema = z
  .string()
  .trim()
  .toLowerCase()
  .default('false')
  .refine((value) => ['true', 'false', '1', '0'].includes(value), {
    message: 'Must be "true" or "false"',
  })
  .transform((value) => value === 'true' || value === '1');

const corsOriginsSchema = z
  .string()
  .trim()
  .min(1, 'CORS_ALLOWED_ORIGINS must contain at least one origin')
  .transform((raw) =>
    raw
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  )
  .refine((origins) => origins.length > 0, {
    message: 'CORS_ALLOWED_ORIGINS must contain at least one valid origin',
  });

const nonMaskedSecretSchema = (name: string) =>
  z
    .string()
    .trim()
    .min(20, `${name} is required`)
    .refine((value) => !value.includes('•'), {
      message: `${name} still contains masked placeholder bullets; copy the revealed key from Supabase API Keys settings`,
    });

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default(process.env['VERCEL'] ? 'production' : 'development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    TRUST_PROXY: booleanStringSchema,
    CORS_ALLOWED_ORIGINS: corsOriginsSchema,

    SUPABASE_URL: z.string().url('SUPABASE_URL must be a valid URL'),
    SUPABASE_PUBLISHABLE_KEY: nonMaskedSecretSchema('SUPABASE_PUBLISHABLE_KEY'),
    SUPABASE_SECRET_KEY: nonMaskedSecretSchema('SUPABASE_SECRET_KEY'),
    SUPABASE_JWKS_URL: z.string().url('SUPABASE_JWKS_URL must be a valid URL').optional(),

    CRON_SECRET: z.string().min(32, 'CRON_SECRET must be at least 32 characters'),

    EXCHANGE_RATE_API_BASE_URL: z
      .string()
      .url('EXCHANGE_RATE_API_BASE_URL must be a valid URL')
      .default('https://api.frankfurter.dev/v2'),
    EXCHANGE_RATE_BASE_CURRENCY: z
      .string()
      .regex(/^[A-Z]{3}$/, 'EXCHANGE_RATE_BASE_CURRENCY must be a 3-letter uppercase code')
      .default('EUR'),
    EXCHANGE_RATE_STALE_HOURS: z.coerce.number().int().min(1).max(720).default(48),

    EXPO_PUSH_API_URL: z
      .string()
      .url('EXPO_PUSH_API_URL must be a valid URL')
      .default('https://exp.host/--/api/v2/push'),
    EXPO_ACCESS_TOKEN: z
      .string()
      .optional()
      .transform((value) => (value && value.trim().length > 0 ? value.trim() : undefined)),

    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(120),
    JOB_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
    JOB_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(1).default(30),

    NOTIFICATION_WINDOW_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
  })
  .transform((data) => ({
    ...data,
    SUPABASE_JWKS_URL:
      data.SUPABASE_JWKS_URL ??
      `${data.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/.well-known/jwks.json`,
  }))
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production' && data.CORS_ALLOWED_ORIGINS.includes('*')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['CORS_ALLOWED_ORIGINS'],
        message: 'Wildcard "*" is not allowed in CORS_ALLOWED_ORIGINS in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return result.data;
}

export const env: Env = parseEnv();
