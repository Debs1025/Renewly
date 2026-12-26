import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery, unwrapQuery } from '../db/query.js';
import { notFound } from '../middlewares/errorHandler.js';
import type { CarrierRuleRow } from '../models/config.model.js';
import type { SimCardWithCarrierRow, SimCardWithDeadlines } from '../models/simCard.model.js';
import type { CreateSimCardBody, UpdateSimCardBody } from '../validators/simCard.validator.js';
import { addDaysUtc } from './dateEngine.js';

const SIM_CARD_WITH_CARRIER_SELECT = `
  id,
  user_id,
  label,
  masked_number,
  carrier_rule_id,
  last_regular_load_at,
  regular_load_balance,
  currency_code,
  last_paid_activity_at,
  notes,
  is_primary_otp,
  created_at,
  updated_at,
  carrier_rule:carrier_rules (
    id,
    country_code,
    carrier_slug,
    display_name,
    regular_load_validity_days,
    sim_inactivity_days,
    sim_rule_notes,
    source_url,
    last_verified_at,
    deep_link_url,
    is_active
  )
`;

function normalizeSimCardRow(raw: Record<string, unknown>): SimCardWithCarrierRow {
  const carrierRaw = raw['carrier_rule'];
  const carrierRule = (
    Array.isArray(carrierRaw) ? carrierRaw[0] : carrierRaw
  ) as CarrierRuleRow;

  const rawBalance = raw['regular_load_balance'];
  return {
    id: String(raw['id']),
    user_id: String(raw['user_id']),
    label: String(raw['label']),
    masked_number: String(raw['masked_number']),
    carrier_rule_id: String(raw['carrier_rule_id']),
    last_regular_load_at: (raw['last_regular_load_at'] as string | null) ?? null,
    regular_load_balance: rawBalance === null || rawBalance === undefined ? null : Number(rawBalance),
    currency_code: String(raw['currency_code']),
    last_paid_activity_at: (raw['last_paid_activity_at'] as string | null) ?? null,
    notes: (raw['notes'] as string | null) ?? null,
    is_primary_otp: Boolean(raw['is_primary_otp']),
    created_at: String(raw['created_at']),
    updated_at: String(raw['updated_at']),
    carrier_rule: carrierRule,
  };
}

/**
 * Computes prepaid load expiry and SIM inactivity cutoff strictly from the
 * database-driven carrier_rules record (never hardcoded carrier logic).
 */
export function computeSimDeadlines(simCard: SimCardWithCarrierRow): SimCardWithDeadlines {
  const { carrier_rule: carrierRule } = simCard;

  const loadExpiresAt = simCard.last_regular_load_at
    ? addDaysUtc(
        new Date(simCard.last_regular_load_at),
        carrierRule.regular_load_validity_days,
      ).toISOString()
    : null;

  const activityBaseIso = simCard.last_paid_activity_at ?? simCard.last_regular_load_at;
  const simDeactivationAt = activityBaseIso
    ? addDaysUtc(new Date(activityBaseIso), carrierRule.sim_inactivity_days).toISOString()
    : null;

  return {
    ...simCard,
    load_expires_at: loadExpiresAt,
    sim_deactivation_at: simDeactivationAt,
  };
}

export async function listSimCards(
  supabase: SupabaseClient,
  userId: string,
): Promise<SimCardWithDeadlines[]> {
  const rows = (await unwrapListQuery(
    supabase
      .from('sim_cards')
      .select(SIM_CARD_WITH_CARRIER_SELECT)
      .eq('user_id', userId)
      .order('is_primary_otp', { ascending: false })
      .order('created_at', { ascending: true }),
  )) as Array<Record<string, unknown>>;

  return rows.map((row) => computeSimDeadlines(normalizeSimCardRow(row)));
}

export async function getSimCardById(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<SimCardWithDeadlines> {
  const row = (await unwrapNullableQuery(
    supabase
      .from('sim_cards')
      .select(SIM_CARD_WITH_CARRIER_SELECT)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle(),
  )) as Record<string, unknown> | null;

  if (!row) {
    throw notFound('SIM card not found', 'SIM_CARD_NOT_FOUND');
  }
  return computeSimDeadlines(normalizeSimCardRow(row));
}

export async function createSimCard(
  supabase: SupabaseClient,
  userId: string,
  payload: CreateSimCardBody,
): Promise<SimCardWithDeadlines> {
  const row = (await unwrapQuery(
    supabase
      .from('sim_cards')
      .insert({
        user_id: userId,
        label: payload.label,
        masked_number: payload.masked_number,
        carrier_rule_id: payload.carrier_rule_id,
        last_regular_load_at: payload.last_regular_load_at ?? null,
        regular_load_balance: payload.regular_load_balance ?? null,
        currency_code: payload.currency_code,
        last_paid_activity_at: payload.last_paid_activity_at ?? null,
        notes: payload.notes ?? null,
        is_primary_otp: payload.is_primary_otp,
      })
      .select(SIM_CARD_WITH_CARRIER_SELECT)
      .single(),
  )) as Record<string, unknown>;

  return computeSimDeadlines(normalizeSimCardRow(row));
}

export async function updateSimCard(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  patch: UpdateSimCardBody,
): Promise<SimCardWithDeadlines> {
  const row = (await unwrapNullableQuery(
    supabase
      .from('sim_cards')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select(SIM_CARD_WITH_CARRIER_SELECT)
      .maybeSingle(),
  )) as Record<string, unknown> | null;

  if (!row) {
    throw notFound('SIM card not found', 'SIM_CARD_NOT_FOUND');
  }
  return computeSimDeadlines(normalizeSimCardRow(row));
}

export async function deleteSimCard(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const rows = await unwrapListQuery(
    supabase.from('sim_cards').delete().eq('id', id).eq('user_id', userId).select('id'),
  );
  if (rows.length === 0) {
    throw notFound('SIM card not found', 'SIM_CARD_NOT_FOUND');
  }
}

export async function listSimCardsByUserIds(
  serviceSupabase: SupabaseClient,
  userIds: string[],
): Promise<SimCardWithCarrierRow[]> {
  if (userIds.length === 0) {
    return [];
  }
  const rows = (await unwrapListQuery(
    serviceSupabase
      .from('sim_cards')
      .select(SIM_CARD_WITH_CARRIER_SELECT)
      .in('user_id', userIds),
  )) as Array<Record<string, unknown>>;

  return rows.map(normalizeSimCardRow);
}
