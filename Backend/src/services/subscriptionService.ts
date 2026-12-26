import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery, unwrapQuery } from '../db/query.js';
import { badRequest, notFound } from '../middlewares/errorHandler.js';
import type { MarkSubscriptionPaidRpcParams, SubscriptionRow } from '../models/subscription.model.js';
import type { CycleUnit } from '../validators/common.validator.js';
import type {
  CancelSubscriptionBody,
  CreateSubscriptionBody,
  DeadlineMode,
  ListSubscriptionsQuery,
  MarkPaidBody,
  SubscriptionStatus,
  UpdateSubscriptionBody,
} from '../validators/subscription.validator.js';
import { getBillingCycleByCode } from './configService.js';
import { advanceDueDate, getZonedDateParts } from './dateEngine.js';
import { getProfileById } from './profileService.js';

const SUBSCRIPTION_COLUMNS = `
  id,
  user_id,
  title,
  deadline_mode,
  status,
  service_directory_id,
  category_id,
  payment_source_id,
  sim_card_id,
  amount,
  currency_code,
  billing_cycle_code,
  custom_unit,
  custom_interval,
  anchor_day,
  started_at,
  next_due_at,
  trial_ends_at,
  rollover_capable,
  data_allowance_gb,
  notes,
  custom_reminder_offsets_min,
  canceled_at,
  created_at,
  updated_at
`;

function normalizeSubscriptionRow(raw: Record<string, unknown>): SubscriptionRow {
  const dataAllowance = raw['data_allowance_gb'];
  return {
    id: String(raw['id']),
    user_id: String(raw['user_id']),
    title: String(raw['title']),
    deadline_mode: raw['deadline_mode'] as DeadlineMode,
    status: raw['status'] as SubscriptionStatus,
    service_directory_id: (raw['service_directory_id'] as string | null) ?? null,
    category_id: String(raw['category_id']),
    payment_source_id: (raw['payment_source_id'] as string | null) ?? null,
    sim_card_id: (raw['sim_card_id'] as string | null) ?? null,
    amount: Number(raw['amount']),
    currency_code: String(raw['currency_code']),
    billing_cycle_code: (raw['billing_cycle_code'] as string | null) ?? null,
    custom_unit: (raw['custom_unit'] as CycleUnit | null) ?? null,
    custom_interval:
      raw['custom_interval'] === null || raw['custom_interval'] === undefined
        ? null
        : Number(raw['custom_interval']),
    anchor_day:
      raw['anchor_day'] === null || raw['anchor_day'] === undefined
        ? null
        : Number(raw['anchor_day']),
    started_at: String(raw['started_at']),
    next_due_at: String(raw['next_due_at']),
    trial_ends_at: (raw['trial_ends_at'] as string | null) ?? null,
    rollover_capable: Boolean(raw['rollover_capable']),
    data_allowance_gb:
      dataAllowance === null || dataAllowance === undefined ? null : Number(dataAllowance),
    notes: (raw['notes'] as string | null) ?? null,
    custom_reminder_offsets_min: (raw['custom_reminder_offsets_min'] as number[] | null) ?? null,
    canceled_at: (raw['canceled_at'] as string | null) ?? null,
    created_at: String(raw['created_at']),
    updated_at: String(raw['updated_at']),
  };
}

async function resolveSubscriptionCycle(
  supabase: SupabaseClient,
  billingCycleCode: string | null | undefined,
  customUnit: CycleUnit | null | undefined,
  customInterval: number | null | undefined,
): Promise<{ unit: CycleUnit; interval: number }> {
  if (billingCycleCode) {
    const preset = await getBillingCycleByCode(supabase, billingCycleCode);
    if (!preset) {
      throw badRequest('Unknown billing_cycle_code', [], 'INVALID_BILLING_CYCLE');
    }
    return { unit: preset.unit, interval: preset.interval_value };
  }

  if (customUnit && customInterval) {
    return { unit: customUnit, interval: customInterval };
  }

  throw badRequest('Subscription is missing a valid billing cycle configuration');
}

export async function listSubscriptions(
  supabase: SupabaseClient,
  userId: string,
  filters: ListSubscriptionsQuery = {},
): Promise<SubscriptionRow[]> {
  let query = supabase
    .from('subscriptions')
    .select(SUBSCRIPTION_COLUMNS)
    .eq('user_id', userId)
    .order('next_due_at', { ascending: true });

  if (filters.status) {
    query = query.eq('status', filters.status);
  }
  if (filters.deadline_mode) {
    query = query.eq('deadline_mode', filters.deadline_mode);
  }
  if (filters.sim_card_id) {
    query = query.eq('sim_card_id', filters.sim_card_id);
  }

  const rows = (await unwrapListQuery(query)) as Array<Record<string, unknown>>;
  return rows.map(normalizeSubscriptionRow);
}

export async function getSubscriptionById(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<SubscriptionRow> {
  const row = (await unwrapNullableQuery(
    supabase
      .from('subscriptions')
      .select(SUBSCRIPTION_COLUMNS)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle(),
  )) as Record<string, unknown> | null;

  if (!row) {
    throw notFound('Subscription not found', 'SUBSCRIPTION_NOT_FOUND');
  }
  return normalizeSubscriptionRow(row);
}

export async function createSubscription(
  supabase: SupabaseClient,
  userId: string,
  body: CreateSubscriptionBody,
): Promise<SubscriptionRow> {
  const [profile, cycle] = await Promise.all([
    getProfileById(supabase, userId),
    resolveSubscriptionCycle(
      supabase,
      body.billing_cycle_code,
      body.custom_unit,
      body.custom_interval,
    ),
  ]);

  let anchorDay = body.anchor_day ?? null;
  if (anchorDay === null && (cycle.unit === 'month' || cycle.unit === 'year')) {
    const timeZone = profile?.timezone ?? 'UTC';
    anchorDay = getZonedDateParts(new Date(body.next_due_at), timeZone).day;
  }

  const row = (await unwrapQuery(
    supabase
      .from('subscriptions')
      .insert({
        user_id: userId,
        title: body.title,
        deadline_mode: body.deadline_mode,
        status: body.status,
        service_directory_id: body.service_directory_id ?? null,
        category_id: body.category_id,
        payment_source_id: body.payment_source_id ?? null,
        sim_card_id: body.sim_card_id ?? null,
        amount: body.amount,
        currency_code: body.currency_code,
        billing_cycle_code: body.billing_cycle_code ?? null,
        custom_unit: body.custom_unit ?? null,
        custom_interval: body.custom_interval ?? null,
        anchor_day: anchorDay,
        started_at: body.started_at ?? new Date().toISOString(),
        next_due_at: body.next_due_at,
        trial_ends_at: body.trial_ends_at ?? null,
        rollover_capable: body.rollover_capable,
        data_allowance_gb: body.data_allowance_gb ?? null,
        notes: body.notes ?? null,
        custom_reminder_offsets_min: body.custom_reminder_offsets_min ?? null,
      })
      .select(SUBSCRIPTION_COLUMNS)
      .single(),
  )) as Record<string, unknown>;

  return normalizeSubscriptionRow(row);
}

export async function updateSubscription(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  patch: UpdateSubscriptionBody,
): Promise<SubscriptionRow> {
  const row = (await unwrapNullableQuery(
    supabase
      .from('subscriptions')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .select(SUBSCRIPTION_COLUMNS)
      .maybeSingle(),
  )) as Record<string, unknown> | null;

  if (!row) {
    throw notFound('Subscription not found', 'SUBSCRIPTION_NOT_FOUND');
  }
  return normalizeSubscriptionRow(row);
}

export async function deleteSubscription(
  supabase: SupabaseClient,
  userId: string,
  id: string,
): Promise<void> {
  const rows = await unwrapListQuery(
    supabase.from('subscriptions').delete().eq('id', id).eq('user_id', userId).select('id'),
  );
  if (rows.length === 0) {
    throw notFound('Subscription not found', 'SUBSCRIPTION_NOT_FOUND');
  }
}

export async function markSubscriptionPaid(
  supabase: SupabaseClient,
  userId: string,
  id: string,
  body: MarkPaidBody,
): Promise<SubscriptionRow> {
  const [subscription, profile] = await Promise.all([
    getSubscriptionById(supabase, userId, id),
    getProfileById(supabase, userId),
  ]);

  if (subscription.status === 'canceled') {
    throw badRequest('Cannot mark a canceled subscription as paid', [], 'SUBSCRIPTION_CANCELED');
  }

  const cycle = await resolveSubscriptionCycle(
    supabase,
    subscription.billing_cycle_code,
    subscription.custom_unit,
    subscription.custom_interval,
  );

  const timeZone = profile?.timezone ?? 'UTC';
  const baseDate =
    subscription.status === 'trial' && subscription.trial_ends_at
      ? new Date(subscription.trial_ends_at)
      : new Date(subscription.next_due_at);

  const advanced = advanceDueDate({
    currentDueAt: baseDate,
    unit: cycle.unit,
    interval: cycle.interval,
    anchorDay: subscription.anchor_day,
    timeZone,
  });

  const rpcParams: MarkSubscriptionPaidRpcParams = {
    p_subscription_id: subscription.id,
    p_next_due_at: advanced.nextDueAt.toISOString(),
    p_anchor_day: advanced.anchorDay,
    p_amount: body.amount ?? null,
    p_occurred_at: body.occurred_at ?? new Date().toISOString(),
    p_source: body.source,
    p_external_dedup_hash: body.external_dedup_hash ?? null,
  };

  const updated = (await unwrapQuery(
    supabase.rpc('mark_subscription_paid', rpcParams),
  )) as Record<string, unknown>;

  return normalizeSubscriptionRow(updated);
}

export async function cancelSubscription(
  supabase: SupabaseClient,
  id: string,
  body: CancelSubscriptionBody,
): Promise<SubscriptionRow> {
  const updated = (await unwrapQuery(
    supabase.rpc('cancel_subscription', {
      p_subscription_id: id,
      p_canceled_at: body.canceled_at ?? new Date().toISOString(),
    }),
  )) as Record<string, unknown>;

  return normalizeSubscriptionRow(updated);
}

export async function listTrackableSubscriptionsByUserIds(
  serviceSupabase: SupabaseClient,
  userIds: string[],
): Promise<SubscriptionRow[]> {
  if (userIds.length === 0) {
    return [];
  }
  const rows = (await unwrapListQuery(
    serviceSupabase
      .from('subscriptions')
      .select(SUBSCRIPTION_COLUMNS)
      .in('user_id', userIds)
      .in('status', ['active', 'trial']),
  )) as Array<Record<string, unknown>>;

  return rows.map(normalizeSubscriptionRow);
}
