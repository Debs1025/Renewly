import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery, unwrapQuery } from '../db/query.js';
import { notFound } from '../middlewares/errorHandler.js';
import type { PaymentSourceRow } from '../models/paymentSource.model.js';
import type {
  CreatePaymentSourceBody,
  UpdatePaymentSourceBody,
} from '../validators/paymentSource.validator.js';

const PAYMENT_SOURCE_COLUMNS =
  'id, user_id, label, source_type, currency_code, last_four, created_at, updated_at';

export async function listPaymentSources(
  supabase: SupabaseClient,
  userId: string,
): Promise<PaymentSourceRow[]> {
  return (await unwrapListQuery(
    supabase
      .from('payment_sources')
      .select(PAYMENT_SOURCE_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: true }),
  )) as PaymentSourceRow[];
}

export async function createPaymentSource(
  supabase: SupabaseClient,
  userId: string,
  payload: CreatePaymentSourceBody,
): Promise<PaymentSourceRow> {
  return (await unwrapQuery(
    supabase
      .from('payment_sources')
      .insert({
        user_id: userId,
        label: payload.label,
        source_type: payload.source_type,
        currency_code: payload.currency_code,
        last_four: payload.last_four ?? null,
      })
      .select(PAYMENT_SOURCE_COLUMNS)
      .single(),
  )) as PaymentSourceRow;
}

export async function updatePaymentSource(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  patch: UpdatePaymentSourceBody,
): Promise<PaymentSourceRow> {
  const updated = (await unwrapNullableQuery(
    supabase
      .from('payment_sources')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select(PAYMENT_SOURCE_COLUMNS)
      .maybeSingle(),
  )) as PaymentSourceRow | null;

  if (!updated) {
    throw notFound('Payment source not found', 'PAYMENT_SOURCE_NOT_FOUND');
  }
  return updated;
}

export async function deletePaymentSource(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const rows = await unwrapListQuery(
    supabase.from('payment_sources').delete().eq('id', id).eq('user_id', userId).select('id'),
  );
  if (rows.length === 0) {
    throw notFound('Payment source not found', 'PAYMENT_SOURCE_NOT_FOUND');
  }
}
