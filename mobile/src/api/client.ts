import { supabase } from '../auth/supabase';
import type { ApiDataEnvelope, ApiErrorDetail, ApiErrorEnvelope } from '../types/api';
import { env } from '../utils/env';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: ApiErrorDetail[];
  public readonly requestId: string | null;
  public readonly isNetworkError: boolean;

  constructor(params: {
    status: number;
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string | null;
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.status = params.status;
    this.code = params.code;
    this.details = params.details ?? [];
    this.requestId = params.requestId ?? null;
    this.isNetworkError = params.isNetworkError ?? false;
  }
}

export function isApiClientError(err: unknown): err is ApiClientError {
  return err instanceof ApiClientError;
}

export function getReadableErrorMessage(err: unknown): string {
  if (isApiClientError(err)) {
    if (err.details.length > 0 && err.details[0]?.message) {
      return err.details[0].message;
    }
    return err.message;
  }
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return 'Something went wrong. Please try again.';
}

// Deduplicate concurrent 401 token refreshes so multiple parallel queries trigger only one refresh call.
let inFlightRefresh: Promise<string | null> | null = null;

async function refreshAccessTokenOnce(): Promise<string | null> {
  if (!inFlightRefresh) {
    inFlightRefresh = (async () => {
      try {
        const { data, error } = await supabase.auth.refreshSession();
        if (error || !data.session?.access_token) {
          return null;
        }
        return data.session.access_token;
      } catch {
        return null;
      } finally {
        inFlightRefresh = null;
      }
    })();
  }
  return inFlightRefresh;
}

async function getCurrentAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

function isErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiErrorEnvelope).error === 'object' &&
    (value as ApiErrorEnvelope).error !== null
  );
}

async function parseErrorResponse(response: Response): Promise<ApiClientError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (isErrorEnvelope(payload)) {
    return new ApiClientError({
      status: response.status,
      code: payload.error.code || 'API_ERROR',
      message: payload.error.message || `Request failed (${response.status})`,
      details: Array.isArray(payload.error.details) ? payload.error.details : [],
      requestId: payload.error.requestId ?? null,
    });
  }

  return new ApiClientError({
    status: response.status,
    code: 'HTTP_ERROR',
    message:
      response.status >= 500
        ? 'The server is waking up or temporarily unavailable. Please retry in a moment.'
        : `Request failed with status ${response.status}.`,
  });
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

async function executeFetch(
  url: string,
  options: ApiRequestOptions,
  accessToken: string | null,
): Promise<Response> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  try {
    return await fetch(url, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: options.signal,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    throw new ApiClientError({
      status: 0,
      code: isAbort ? 'REQUEST_ABORTED' : 'NETWORK_ERROR',
      message: isAbort
        ? 'Request was canceled.'
        : 'Cannot reach the Renewly API. Check your internet connection or API URL in /mobile/.env.',
      isNetworkError: !isAbort,
    });
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${env.EXPO_PUBLIC_API_BASE_URL}${normalizedPath}`;

  const token = await getCurrentAccessToken();
  let response = await executeFetch(url, options, token);

  // Retry once on 401 after refreshing the Supabase session; sign out cleanly on failure
  // without wiping Zustand form drafts.
  if (response.status === 401) {
    const refreshedToken = await refreshAccessTokenOnce();
    if (refreshedToken) {
      response = await executeFetch(url, options, refreshedToken);
    }

    if (response.status === 401) {
      await supabase.auth.signOut().catch(() => undefined);
      throw new ApiClientError({
        status: 401,
        code: 'SESSION_EXPIRED',
        message: 'Your session expired. Sign in again — any unsaved form drafts are preserved.',
      });
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  if (!text) {
    return undefined as T;
  }

  const parsed = JSON.parse(text) as ApiDataEnvelope<T> | T;
  if (typeof parsed === 'object' && parsed !== null && 'data' in parsed) {
    return (parsed as ApiDataEnvelope<T>).data;
  }
  return parsed as T;
}
