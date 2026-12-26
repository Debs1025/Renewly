import { fromSupabaseUrl } from '@supabase/server';
import { verifyCredentials } from '@supabase/server/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { createUserClient, getSupabaseServerEnv } from '../db/client.js';
import { unauthorized } from './errorHandler.js';

export interface AuthContext {
  userId: string;
  email?: string;
  supabase: SupabaseClient;
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  const [scheme, token] = headerValue.trim().split(/\s+/);
  if (!scheme || scheme.toLowerCase() !== 'bearer' || !token) {
    return null;
  }
  return token;
}

/**
 * Verifies the caller's Supabase Auth JWT via JWKS (@supabase/server)
 * and builds a per-request RLS-enforced Supabase client.
 */
export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req.header('authorization'));
  if (!token) {
    throw unauthorized('Missing or malformed Authorization Bearer token');
  }

  const { data: auth, error } = await verifyCredentials(
    { token, apikey: null },
    {
      auth: 'user',
      issuer: fromSupabaseUrl(env.SUPABASE_URL),
      env: getSupabaseServerEnv(),
    },
  );

  if (error || !auth?.userClaims) {
    throw unauthorized('Invalid or expired authentication token');
  }

  req.user = {
    id: auth.userClaims.id,
    email: auth.userClaims.email,
  };
  req.supabase = createUserClient(token);
  next();
}

export function requireAuthContext(req: Request): AuthContext {
  if (!req.user || !req.supabase) {
    throw unauthorized('Authentication context is missing');
  }
  return {
    userId: req.user.id,
    email: req.user.email,
    supabase: req.supabase,
  };
}
