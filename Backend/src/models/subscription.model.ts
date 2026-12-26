import type { CycleUnit } from '../validators/common.validator.js';
import type { DeadlineMode, SubscriptionStatus } from '../validators/subscription.validator.js';

export interface SubscriptionRow {
  id: string;
  user_id: string;
  title: string;
  deadline_mode: DeadlineMode;
  status: SubscriptionStatus;
  service_directory_id: string | null;
  category_id: string;
  payment_source_id: string | null;
  sim_card_id: string | null;
  amount: number;
  currency_code: string;
  billing_cycle_code: string | null;
  custom_unit: CycleUnit | null;
  custom_interval: number | null;
  anchor_day: number | null;
  started_at: string;
  next_due_at: string;
  trial_ends_at: string | null;
  rollover_capable: boolean;
  data_allowance_gb: number | null;
  notes: string | null;
  custom_reminder_offsets_min: number[] | null;
  canceled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MarkSubscriptionPaidRpcParams {
  p_subscription_id: string;
  p_next_due_at: string;
  p_anchor_day: number | null;
  p_amount: number | null;
  p_occurred_at: string;
  p_source: 'manual' | 'ocr' | 'gmail' | 'system';
  p_external_dedup_hash: string | null;
}
