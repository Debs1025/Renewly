import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery, unwrapQuery } from '../db/query.js';
import { notFound } from '../middlewares/errorHandler.js';
import type { ProfileRow, ProfileUpdatePatch } from '../models/profile.model.js';
import type { UpdateProfileBody } from '../validators/profile.validator.js';

const PROFILE_COLUMNS =
  'id, display_name, base_currency_code, timezone, payday_schedule, default_reminder_offsets_min, onboarding_completed_at, created_at, updated_at';

export async function getProfileById(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProfileRow | null> {
  return (await unwrapNullableQuery(
    supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle(),
  )) as ProfileRow | null;
}

export async function requireProfileById(
  supabase: SupabaseClient,
  userId: string,
): Promise<ProfileRow> {
  const profile = await getProfileById(supabase, userId);
  if (!profile) {
    throw notFound('User profile not found', 'PROFILE_NOT_FOUND');
  }
  return profile;
}

export async function updateUserProfile(
  supabase: SupabaseClient,
  userId: string,
  body: UpdateProfileBody,
): Promise<ProfileRow> {
  const patch: ProfileUpdatePatch = {};
  if (body.display_name !== undefined) {
    patch.display_name = body.display_name;
  }
  if (body.base_currency_code !== undefined) {
    patch.base_currency_code = body.base_currency_code;
  }
  if (body.timezone !== undefined) {
    patch.timezone = body.timezone;
  }
  if (body.payday_schedule !== undefined) {
    patch.payday_schedule = body.payday_schedule;
  }
  if (body.default_reminder_offsets_min !== undefined) {
    patch.default_reminder_offsets_min = body.default_reminder_offsets_min;
  }
  if (body.mark_onboarding_complete === true) {
    patch.onboarding_completed_at = new Date().toISOString();
  }

  return (await unwrapQuery(
    supabase.from('profiles').update(patch).eq('id', userId).select(PROFILE_COLUMNS).single(),
  )) as ProfileRow;
}

export async function listProfilesByIds(
  serviceSupabase: SupabaseClient,
  userIds: string[],
): Promise<ProfileRow[]> {
  if (userIds.length === 0) {
    return [];
  }
  return (await unwrapListQuery(
    serviceSupabase.from('profiles').select(PROFILE_COLUMNS).in('id', userIds),
  )) as ProfileRow[];
}
