import { describe, expect, it, vi } from 'vitest';
import type { DeviceRow } from '../src/models/device.model.js';
import type {
  ClaimNotificationSlotInput,
  NotificationLogRow,
} from '../src/models/notificationLog.model.js';
import type { ProfileRow } from '../src/models/profile.model.js';
import type { SubscriptionRow } from '../src/models/subscription.model.js';
import {
  runCheckPushReceipts,
  runDispatchNotifications,
  type NotificationJobDeps,
} from '../src/services/notificationJobService.js';

function createFixture() {
  const now = new Date('2026-12-26T10:00:00Z');
  const dueAt = '2026-12-26T10:55:00Z'; // 55 min ahead -> within 60-min offset + 15-min window

  const devices: DeviceRow[] = [
    {
      id: 'device-1',
      user_id: 'user-1',
      device_install_id: 'install-1',
      expo_push_token: 'ExponentPushToken[valid-device-1]',
      platform: 'android',
      app_version: '1.0.0',
      is_active: true,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
    {
      id: 'device-2',
      user_id: 'user-1',
      device_install_id: 'install-2',
      expo_push_token: 'ExponentPushToken[dead-device-2]',
      platform: 'ios',
      app_version: '1.0.0',
      is_active: true,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
  ];

  const profiles: ProfileRow[] = [
    {
      id: 'user-1',
      display_name: 'Test User',
      base_currency_code: 'PHP',
      timezone: 'Asia/Manila',
      payday_schedule: { type: 'semi_monthly', days: [15, 30] },
      default_reminder_offsets_min: [60],
      onboarding_completed_at: now.toISOString(),
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
  ];

  const subscriptions: SubscriptionRow[] = [
    {
      id: 'sub-1',
      user_id: 'user-1',
      title: 'Netflix Standard',
      deadline_mode: 'auto_renew',
      status: 'active',
      service_directory_id: null,
      category_id: 'cat-1',
      payment_source_id: null,
      sim_card_id: null,
      amount: 399,
      currency_code: 'PHP',
      billing_cycle_code: 'monthly_1',
      custom_unit: null,
      custom_interval: null,
      anchor_day: 26,
      started_at: '2026-11-26T10:55:00Z',
      next_due_at: dueAt,
      trial_ends_at: null,
      rollover_capable: false,
      data_allowance_gb: null,
      notes: null,
      custom_reminder_offsets_min: null,
      canceled_at: null,
      created_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
  ];

  return { now, devices, profiles, subscriptions };
}

describe('notificationJobService', () => {
  it('enforces idempotency across retries and deactivates only the DeviceNotRegistered device', async () => {
    const { now, devices, profiles, subscriptions } = createFixture();
    const claimedKeys = new Set<string>();
    const deactivatedDeviceIds: string[] = [];

    const sendPush = vi.fn().mockResolvedValue([
      { status: 'ok', id: 'ticket-device-1' },
      {
        status: 'error',
        message: 'Device is no longer registered',
        details: { error: 'DeviceNotRegistered' },
      },
    ]);

    const updateLog = vi.fn().mockResolvedValue(undefined);

    const deps: NotificationJobDeps = {
      listActiveDevices: async () => devices,
      listProfiles: async () => profiles,
      listSubscriptions: async () => subscriptions,
      listSimCards: async () => [],
      claimSlot: async (input: ClaimNotificationSlotInput) => {
        const key = `${input.device_id}:${input.entity_type}:${input.entity_id}:${input.offset_minutes}:${input.target_deadline_at}`;
        if (claimedKeys.has(key)) {
          return null;
        }
        claimedKeys.add(key);
        return {
          id: `log-${claimedKeys.size}`,
          user_id: input.user_id,
          device_id: input.device_id,
          entity_type: input.entity_type,
          entity_id: input.entity_id,
          offset_minutes: input.offset_minutes,
          target_deadline_at: input.target_deadline_at,
          status: 'pending',
          expo_ticket_id: null,
          error_message: null,
          sent_at: null,
          created_at: now.toISOString(),
          updated_at: now.toISOString(),
        };
      },
      updateLog,
      listSentLogs: async () => [],
      deactivateDevices: async (ids) => {
        deactivatedDeviceIds.push(...ids);
        return ids.length;
      },
      sendPush,
      getReceipts: async () => ({}),
    };

    const firstRun = await runDispatchNotifications(deps, { now, windowMinutes: 15 });
    expect(firstRun).toEqual({
      candidates_evaluated: 2,
      claimed_count: 2,
      skipped_duplicates: 0,
      sent_count: 1,
      failed_count: 1,
      deactivated_devices: 1,
    });
    expect(deactivatedDeviceIds).toEqual(['device-2']);
    expect(sendPush).toHaveBeenCalledTimes(1);

    const secondRun = await runDispatchNotifications(deps, { now, windowMinutes: 15 });
    expect(secondRun).toEqual({
      candidates_evaluated: 2,
      claimed_count: 0,
      skipped_duplicates: 2,
      sent_count: 0,
      failed_count: 0,
      deactivated_devices: 0,
    });
    expect(sendPush).toHaveBeenCalledTimes(1);
  });

  it('cleans up only dead devices when polling Expo push receipts', async () => {
    const deactivated: string[] = [];
    const logs: NotificationLogRow[] = [
      {
        id: 'log-ok',
        user_id: 'user-1',
        device_id: 'device-1',
        entity_type: 'subscription',
        entity_id: 'sub-1',
        offset_minutes: 60,
        target_deadline_at: '2026-12-26T10:55:00Z',
        status: 'sent',
        expo_ticket_id: 'ticket-ok',
        error_message: null,
        sent_at: '2026-12-26T10:00:00Z',
        created_at: '2026-12-26T10:00:00Z',
        updated_at: '2026-12-26T10:00:00Z',
      },
      {
        id: 'log-dead',
        user_id: 'user-1',
        device_id: 'device-2',
        entity_type: 'subscription',
        entity_id: 'sub-1',
        offset_minutes: 60,
        target_deadline_at: '2026-12-26T10:55:00Z',
        status: 'sent',
        expo_ticket_id: 'ticket-dead',
        error_message: null,
        sent_at: '2026-12-26T10:00:00Z',
        created_at: '2026-12-26T10:00:00Z',
        updated_at: '2026-12-26T10:00:00Z',
      },
    ];

    const deps: NotificationJobDeps = {
      listActiveDevices: async () => [],
      listProfiles: async () => [],
      listSubscriptions: async () => [],
      listSimCards: async () => [],
      claimSlot: async () => null,
      updateLog: vi.fn().mockResolvedValue(undefined),
      listSentLogs: async () => logs,
      deactivateDevices: async (ids) => {
        deactivated.push(...ids);
        return ids.length;
      },
      sendPush: async () => [],
      getReceipts: async () => ({
        'ticket-ok': { status: 'ok' },
        'ticket-dead': {
          status: 'error',
          message: 'Token expired',
          details: { error: 'DeviceNotRegistered' },
        },
      }),
    };

    const result = await runCheckPushReceipts(deps);
    expect(result).toEqual({
      checked_count: 2,
      ok_count: 1,
      failed_count: 1,
      deactivated_devices: 1,
    });
    expect(deactivated).toEqual(['device-2']);
  });
});
