import type { SupabaseClient } from '@supabase/supabase-js';
import type { BillingCycleRow } from '../models/config.model.js';
import type { SubscriptionRow } from '../models/subscription.model.js';
import type { CycleUnit } from '../validators/common.validator.js';
import { getBillingCycles } from './configService.js';
import {
  calendarDaysUntil,
  getMonthlyMultiplier,
  getNextPaydayCutoff,
  getYearlyMultiplier,
} from './dateEngine.js';
import {
  convertCurrency,
  getLatestExchangeRates,
  isRateSnapshotStale,
} from './exchangeRateService.js';
import { requireProfileById } from './profileService.js';
import { listSimCards } from './simCardService.js';
import { listSubscriptions } from './subscriptionService.js';

export type TimelineEntityType = 'subscription' | 'trial' | 'sim_load' | 'sim_deactivation';
export type ActionHint = 'cancel_to_stop_charge' | 'top_up_to_keep_alive';

export interface TimelineItem {
  entity_type: TimelineEntityType;
  entity_id: string;
  title: string;
  deadline_at: string;
  days_remaining: number;
  deadline_mode: 'auto_renew' | 'manual_expiry';
  action_hint: ActionHint;
  status: string;
  amount: number | null;
  currency_code: string | null;
  converted_amount: number | null;
  is_primary_otp: boolean;
}

export interface UnconvertedItem {
  entity_id: string;
  title: string;
  amount: number;
  currency_code: string;
}

export interface DashboardSummary {
  base_currency_code: string;
  timezone: string;
  rate_observed_date: string | null;
  rate_is_stale: boolean;
  totals: {
    active_monthly_burn: number;
    active_yearly_burn: number;
    active_subscription_count: number;
    quarantined_trial_count: number;
  };
  payday_forecast: {
    next_payday_at: string;
    auto_renew_total: number;
    manual_expiry_total: number;
    combined_total: number;
    item_count: number;
  };
  timeline: TimelineItem[];
  unconverted_items: UnconvertedItem[];
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveCycle(
  sub: SubscriptionRow,
  cycleMap: Map<string, BillingCycleRow>,
): { unit: CycleUnit; interval: number } | null {
  if (sub.billing_cycle_code) {
    const cycle = cycleMap.get(sub.billing_cycle_code);
    if (cycle) {
      return { unit: cycle.unit, interval: cycle.interval_value };
    }
  }
  if (sub.custom_unit && sub.custom_interval) {
    return { unit: sub.custom_unit, interval: sub.custom_interval };
  }
  return null;
}

export async function buildDashboardSummary(
  supabase: SupabaseClient,
  userId: string,
  staleHours: number,
  now: Date = new Date(),
): Promise<DashboardSummary> {
  const [profile, subscriptions, simCards, billingCycles, latestRates] = await Promise.all([
    requireProfileById(supabase, userId),
    listSubscriptions(supabase, userId),
    listSimCards(supabase, userId),
    getBillingCycles(supabase),
    getLatestExchangeRates(supabase),
  ]);

  const cycleMap = new Map(billingCycles.map((cycle) => [cycle.code, cycle]));
  const { observedDate, isStale } = isRateSnapshotStale(latestRates, staleHours, now);
  const nextPaydayCutoff = getNextPaydayCutoff(profile.payday_schedule, now, profile.timezone);

  const timeline: TimelineItem[] = [];
  const unconvertedItems: UnconvertedItem[] = [];
  const unconvertedIds = new Set<string>();

  let activeMonthlyBurn = 0;
  let activeYearlyBurn = 0;
  let activeSubscriptionCount = 0;
  let quarantinedTrialCount = 0;

  let paydayAutoRenewTotal = 0;
  let paydayManualExpiryTotal = 0;
  let paydayItemCount = 0;

  for (const sub of subscriptions) {
    if (sub.status !== 'active' && sub.status !== 'trial') {
      continue;
    }

    const isTrial = sub.status === 'trial';
    const deadlineIso = isTrial && sub.trial_ends_at ? sub.trial_ends_at : sub.next_due_at;
    const deadlineDate = new Date(deadlineIso);
    const convertedAmount = convertCurrency(
      sub.amount,
      sub.currency_code,
      profile.base_currency_code,
      latestRates,
    );

    if (convertedAmount === null && !unconvertedIds.has(sub.id)) {
      unconvertedIds.add(sub.id);
      unconvertedItems.push({
        entity_id: sub.id,
        title: sub.title,
        amount: sub.amount,
        currency_code: sub.currency_code,
      });
    }

    const actionHint: ActionHint =
      isTrial || sub.deadline_mode === 'auto_renew'
        ? 'cancel_to_stop_charge'
        : 'top_up_to_keep_alive';

    timeline.push({
      entity_type: isTrial ? 'trial' : 'subscription',
      entity_id: sub.id,
      title: sub.title,
      deadline_at: deadlineIso,
      days_remaining: calendarDaysUntil(deadlineDate, now, profile.timezone),
      deadline_mode: sub.deadline_mode,
      action_hint: actionHint,
      status: sub.status,
      amount: sub.amount,
      currency_code: sub.currency_code,
      converted_amount: convertedAmount === null ? null : roundMoney(convertedAmount),
      is_primary_otp: false,
    });

    if (isTrial) {
      quarantinedTrialCount += 1;
      continue;
    }

    activeSubscriptionCount += 1;

    if (convertedAmount !== null) {
      const cycle = resolveCycle(sub, cycleMap);
      if (cycle) {
        activeMonthlyBurn += convertedAmount * getMonthlyMultiplier(cycle.unit, cycle.interval);
        activeYearlyBurn += convertedAmount * getYearlyMultiplier(cycle.unit, cycle.interval);
      }

      if (deadlineDate.getTime() < nextPaydayCutoff.getTime()) {
        paydayItemCount += 1;
        if (sub.deadline_mode === 'auto_renew') {
          paydayAutoRenewTotal += convertedAmount;
        } else {
          paydayManualExpiryTotal += convertedAmount;
        }
      }
    }
  }

  for (const sim of simCards) {
    if (sim.load_expires_at) {
      timeline.push({
        entity_type: 'sim_load',
        entity_id: sim.id,
        title: `${sim.label} — Regular Load Expiry`,
        deadline_at: sim.load_expires_at,
        days_remaining: calendarDaysUntil(new Date(sim.load_expires_at), now, profile.timezone),
        deadline_mode: 'manual_expiry',
        action_hint: 'top_up_to_keep_alive',
        status: 'active',
        amount: sim.regular_load_balance,
        currency_code: sim.currency_code,
        converted_amount:
          sim.regular_load_balance === null
            ? null
            : convertCurrency(
                sim.regular_load_balance,
                sim.currency_code,
                profile.base_currency_code,
                latestRates,
              ),
        is_primary_otp: sim.is_primary_otp,
      });
    }

    if (sim.sim_deactivation_at) {
      timeline.push({
        entity_type: 'sim_deactivation',
        entity_id: sim.id,
        title: `${sim.label} — SIM Inactivity Cutoff`,
        deadline_at: sim.sim_deactivation_at,
        days_remaining: calendarDaysUntil(
          new Date(sim.sim_deactivation_at),
          now,
          profile.timezone,
        ),
        deadline_mode: 'manual_expiry',
        action_hint: 'top_up_to_keep_alive',
        status: 'active',
        amount: null,
        currency_code: sim.currency_code,
        converted_amount: null,
        is_primary_otp: sim.is_primary_otp,
      });
    }
  }

  timeline.sort((a, b) => Date.parse(a.deadline_at) - Date.parse(b.deadline_at));

  return {
    base_currency_code: profile.base_currency_code,
    timezone: profile.timezone,
    rate_observed_date: observedDate,
    rate_is_stale: isStale,
    totals: {
      active_monthly_burn: roundMoney(activeMonthlyBurn),
      active_yearly_burn: roundMoney(activeYearlyBurn),
      active_subscription_count: activeSubscriptionCount,
      quarantined_trial_count: quarantinedTrialCount,
    },
    payday_forecast: {
      next_payday_at: nextPaydayCutoff.toISOString(),
      auto_renew_total: roundMoney(paydayAutoRenewTotal),
      manual_expiry_total: roundMoney(paydayManualExpiryTotal),
      combined_total: roundMoney(paydayAutoRenewTotal + paydayManualExpiryTotal),
      item_count: paydayItemCount,
    },
    timeline,
    unconverted_items: unconvertedItems,
  };
}
