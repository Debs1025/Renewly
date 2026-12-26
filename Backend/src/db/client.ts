import type { SupabaseEnv } from '@supabase/server';
import { createAdminClient, createContextClient } from '@supabase/server/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

export {
  unwrapListQuery,
  unwrapNullableQuery,
  unwrapQuery,
  unwrapVoidQuery,
} from './query.js';

let cachedServerEnv: SupabaseEnv | null = null;
let cachedAdminClient: SupabaseClient | null = null;

export function getSupabaseServerEnv(): SupabaseEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = {
      url: env.SUPABASE_URL,
      publishableKeys: { default: env.SUPABASE_PUBLISHABLE_KEY },
      secretKeys: { default: env.SUPABASE_SECRET_KEY },
      jwks: new URL(env.SUPABASE_JWKS_URL),
    };
  }
  return cachedServerEnv;
}

/**
 * Per-request user-scoped client using the publishable key + caller JWT
 * so PostgreSQL RLS policies and auth.uid() remain enforced.
 */
export function createUserClient(accessToken: string): SupabaseClient {
  return createContextClient({
    auth: { token: accessToken },
    env: getSupabaseServerEnv(),
  });
}

/**
 * Isolated admin client using SUPABASE_SECRET_KEY (bypasses RLS).
 * MUST ONLY be used by /api/v1/jobs/* routes and /api/v1/health.
 */
export function getServiceRoleClient(): SupabaseClient {
  if (!cachedAdminClient) {
    cachedAdminClient = createAdminClient({
      env: getSupabaseServerEnv(),
    });
  }
  return cachedAdminClient;
}
