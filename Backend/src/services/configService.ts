import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery } from '../db/query.js';
import type {
  BillingCycleRow,
  CarrierRuleRow,
  CategoryRow,
  CurrencyRow,
  ServiceDirectoryRow,
} from '../models/config.model.js';

export async function getActiveCurrencies(supabase: SupabaseClient): Promise<CurrencyRow[]> {
  return (await unwrapListQuery(
    supabase
      .from('currencies')
      .select('code, symbol, name, decimal_places, is_active')
      .eq('is_active', true)
      .order('code', { ascending: true }),
  )) as CurrencyRow[];
}

export async function getBillingCycles(supabase: SupabaseClient): Promise<BillingCycleRow[]> {
  return (await unwrapListQuery(
    supabase
      .from('billing_cycles')
      .select('code, label, unit, interval_value, sort_order')
      .order('sort_order', { ascending: true }),
  )) as BillingCycleRow[];
}

export async function getBillingCycleByCode(
  supabase: SupabaseClient,
  code: string,
): Promise<BillingCycleRow | null> {
  return (await unwrapNullableQuery(
    supabase
      .from('billing_cycles')
      .select('code, label, unit, interval_value, sort_order')
      .eq('code', code)
      .maybeSingle(),
  )) as BillingCycleRow | null;
}

export async function getVisibleCategories(supabase: SupabaseClient): Promise<CategoryRow[]> {
  return (await unwrapListQuery(
    supabase
      .from('categories')
      .select('id, slug, label, icon_key, color_token, is_system, owner_user_id')
      .order('is_system', { ascending: false })
      .order('label', { ascending: true }),
  )) as CategoryRow[];
}

export async function getActiveCarrierRules(supabase: SupabaseClient): Promise<CarrierRuleRow[]> {
  return (await unwrapListQuery(
    supabase
      .from('carrier_rules')
      .select(
        'id, country_code, carrier_slug, display_name, regular_load_validity_days, sim_inactivity_days, sim_rule_notes, source_url, last_verified_at, deep_link_url, is_active',
      )
      .eq('is_active', true)
      .order('country_code', { ascending: true })
      .order('display_name', { ascending: true }),
  )) as CarrierRuleRow[];
}

export async function getActiveServiceDirectory(
  supabase: SupabaseClient,
): Promise<ServiceDirectoryRow[]> {
  return (await unwrapListQuery(
    supabase
      .from('service_directory')
      .select(
        'id, name, default_category_id, billing_platform, manage_url, cancel_guide_url, logo_key, is_active',
      )
      .eq('is_active', true)
      .order('name', { ascending: true }),
  )) as ServiceDirectoryRow[];
}
