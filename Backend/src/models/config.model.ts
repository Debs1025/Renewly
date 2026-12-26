import type { CycleUnit } from '../validators/common.validator.js';

export interface CurrencyRow {
  code: string;
  symbol: string;
  name: string;
  decimal_places: number;
  is_active: boolean;
}

export interface BillingCycleRow {
  code: string;
  label: string;
  unit: CycleUnit;
  interval_value: number;
  sort_order: number;
}

export interface CategoryRow {
  id: string;
  slug: string;
  label: string;
  icon_key: string;
  color_token: string;
  is_system: boolean;
  owner_user_id: string | null;
}

export interface CarrierRuleRow {
  id: string;
  country_code: string;
  carrier_slug: string;
  display_name: string;
  regular_load_validity_days: number;
  sim_inactivity_days: number;
  sim_rule_notes: string;
  source_url: string;
  last_verified_at: string;
  deep_link_url: string | null;
  is_active: boolean;
}

export interface ServiceDirectoryRow {
  id: string;
  name: string;
  default_category_id: string | null;
  billing_platform: string;
  manage_url: string | null;
  cancel_guide_url: string | null;
  logo_key: string;
  is_active: boolean;
}
