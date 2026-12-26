import type { CarrierRuleRow } from './config.model.js';

export interface SimCardRow {
  id: string;
  user_id: string;
  label: string;
  masked_number: string;
  carrier_rule_id: string;
  last_regular_load_at: string | null;
  regular_load_balance: number | null;
  currency_code: string;
  last_paid_activity_at: string | null;
  notes: string | null;
  is_primary_otp: boolean;
  created_at: string;
  updated_at: string;
}

export interface SimCardWithCarrierRow extends SimCardRow {
  carrier_rule: CarrierRuleRow;
}

export interface SimCardWithDeadlines extends SimCardWithCarrierRow {
  load_expires_at: string | null;
  sim_deactivation_at: string | null;
}
