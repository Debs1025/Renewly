import { z } from 'zod';

const envSchema = z.object({
  EXPO_PUBLIC_API_BASE_URL: z
    .string()
    .trim()
    .url('EXPO_PUBLIC_API_BASE_URL must be a valid URL (e.g. http://10.0.2.2:4000/api/v1)')
    .transform((url) => url.replace(/\/+$/, '')),
  EXPO_PUBLIC_SUPABASE_URL: z
    .string()
    .trim()
    .url('EXPO_PUBLIC_SUPABASE_URL must be a valid Supabase project URL')
    .transform((url) => url.replace(/\/+$/, '')),
  EXPO_PUBLIC_SUPABASE_ANON_KEY: z
    .string()
    .trim()
    .min(1, 'EXPO_PUBLIC_SUPABASE_ANON_KEY is required'),
  EXPO_PUBLIC_EAS_PROJECT_ID: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type AppEnv = z.infer<typeof envSchema>;

function loadEnv(): AppEnv {
  const raw = {
    EXPO_PUBLIC_API_BASE_URL: process.env['EXPO_PUBLIC_API_BASE_URL'],
    EXPO_PUBLIC_SUPABASE_URL: process.env['EXPO_PUBLIC_SUPABASE_URL'],
    EXPO_PUBLIC_SUPABASE_ANON_KEY: process.env['EXPO_PUBLIC_SUPABASE_ANON_KEY'],
    EXPO_PUBLIC_EAS_PROJECT_ID: process.env['EXPO_PUBLIC_EAS_PROJECT_ID'],
  };

  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(
      `Invalid Renewly mobile configuration in /mobile/.env — ${issues}. Update /mobile/.env and restart Metro.`,
    );
  }

  return parsed.data;
}

export const env: AppEnv = loadEnv();
