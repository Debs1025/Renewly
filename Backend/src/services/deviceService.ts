import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapNullableQuery, unwrapQuery } from '../db/query.js';
import { notFound } from '../middlewares/errorHandler.js';
import type { DeviceRow } from '../models/device.model.js';
import type { RegisterDeviceBody, UpdateDeviceBody } from '../validators/device.validator.js';

const DEVICE_COLUMNS =
  'id, user_id, device_install_id, expo_push_token, platform, app_version, is_active, created_at, updated_at';

export async function registerDevice(
  supabase: SupabaseClient,
  userId: string,
  payload: RegisterDeviceBody,
): Promise<DeviceRow> {
  return (await unwrapQuery(
    supabase
      .from('devices')
      .upsert(
        {
          user_id: userId,
          device_install_id: payload.device_install_id,
          expo_push_token: payload.expo_push_token,
          platform: payload.platform,
          app_version: payload.app_version ?? null,
          is_active: true,
        },
        { onConflict: 'user_id,device_install_id' },
      )
      .select(DEVICE_COLUMNS)
      .single(),
  )) as DeviceRow;
}

export async function updateDevice(
  supabase: SupabaseClient,
  userId: string,
  deviceInstallId: string,
  patch: UpdateDeviceBody,
): Promise<DeviceRow> {
  const updated = (await unwrapNullableQuery(
    supabase
      .from('devices')
      .update(patch)
      .eq('user_id', userId)
      .eq('device_install_id', deviceInstallId)
      .select(DEVICE_COLUMNS)
      .maybeSingle(),
  )) as DeviceRow | null;

  if (!updated) {
    throw notFound('Device registration not found', 'DEVICE_NOT_FOUND');
  }
  return updated;
}

export async function deactivateDevice(
  supabase: SupabaseClient,
  userId: string,
  deviceInstallId: string,
): Promise<DeviceRow> {
  const deactivated = (await unwrapNullableQuery(
    supabase
      .from('devices')
      .update({ is_active: false })
      .eq('user_id', userId)
      .eq('device_install_id', deviceInstallId)
      .select(DEVICE_COLUMNS)
      .maybeSingle(),
  )) as DeviceRow | null;

  if (!deactivated) {
    throw notFound('Device registration not found', 'DEVICE_NOT_FOUND');
  }
  return deactivated;
}

export async function listAllActiveDevices(serviceSupabase: SupabaseClient): Promise<DeviceRow[]> {
  return (await unwrapListQuery(
    serviceSupabase.from('devices').select(DEVICE_COLUMNS).eq('is_active', true),
  )) as DeviceRow[];
}

export async function deactivateDevicesByIds(
  serviceSupabase: SupabaseClient,
  deviceIds: string[],
): Promise<number> {
  if (deviceIds.length === 0) {
    return 0;
  }
  const rows = await unwrapListQuery(
    serviceSupabase.from('devices').update({ is_active: false }).in('id', deviceIds).select('id'),
  );
  return rows.length;
}
