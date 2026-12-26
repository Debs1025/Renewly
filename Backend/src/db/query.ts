import type { PostgrestError } from '@supabase/supabase-js';
import { AppError } from '../middlewares/errorHandler.js';

interface QueryResult<T> {
  data: T | null;
  error: PostgrestError | null;
}

/**
 * Central Supabase query error unwrappers.
 * Any Postgres/PostgREST error is forwarded directly to Express 5's errorHandler.
 */
export async function unwrapQuery<T>(promise: PromiseLike<QueryResult<T>>): Promise<T> {
  const { data, error } = await promise;
  if (error) {
    throw error;
  }
  if (data === null) {
    throw new AppError(404, 'NOT_FOUND', 'Requested record was not found');
  }
  return data;
}

export async function unwrapNullableQuery<T>(
  promise: PromiseLike<QueryResult<T>>,
): Promise<T | null> {
  const { data, error } = await promise;
  if (error) {
    throw error;
  }
  return data ?? null;
}

export async function unwrapListQuery<T>(promise: PromiseLike<QueryResult<T[]>>): Promise<T[]> {
  const { data, error } = await promise;
  if (error) {
    throw error;
  }
  return data ?? [];
}

export async function unwrapVoidQuery(
  promise: PromiseLike<{ error: PostgrestError | null }>,
): Promise<void> {
  const { error } = await promise;
  if (error) {
    throw error;
  }
}
