import type { SupabaseClient } from '@supabase/supabase-js';
import { unwrapListQuery, unwrapVoidQuery } from '../db/query.js';
import type { DeviceRow } from '../models/device.model.js';
import type {
  ClaimNotificationSlotInput,
  NotificationEntityType,
  NotificationLogRow,
  NotificationLogStatus,
} from '../models/notificationLog.model.js';
import type { ProfileRow } from '../models/profile.model.js';
import type { SimCardWithCarrierRow } from '../models/simCard.model.js';
import type { SubscriptionRow } from '../models/subscription.model.js';
import { deactivateDevicesByIds, listAllActiveDevices } from './deviceService.js';
import {
  fetchExpoPushReceipts,
  sendExpoPushMessages,
  type ExpoPushClientOptions,
  type ExpoPushMessage,
  type ExpoPushReceipt,
  type ExpoPushTicket,
} from './expoPushService.js';
import { listProfilesByIds } from './profileService.js';
import { computeSimDeadlines, listSimCardsByUserIds } from './simCardService.js';
import { listTrackableSubscriptionsByUserIds } from './subscriptionService.js';

const MS_PER_MINUTE = 60_000;
const LOG_COLUMNS =
  'id, user_id, device_id, entity_type, entity_id, offset_minutes, target_deadline_at, status, expo_ticket_id, error_message, sent_at, created_at, updated_at';

export interface NotificationCandidate {
  user_id: string;
  device_id: string;
  expo_push_token: string;
  entity_type: NotificationEntityType;
  entity_id: string;
  offset_minutes: number;
  target_deadline_at: string;
  title: string;
  body: string;
}

export interface DispatchNotificationsResult {
  candidates_evaluated: number;
  claimed_count: number;
  skipped_duplicates: number;
  sent_count: number;
  failed_count: number;
  deactivated_devices: number;
}

export interface CheckReceiptsResult {
  checked_count: number;
  ok_count: number;
  failed_count: number;
  deactivated_devices: number;
}

export interface NotificationJobDeps {
  listActiveDevices: () => Promise<DeviceRow[]>;
  listProfiles: (userIds: string[]) => Promise<ProfileRow[]>;
  listSubscriptions: (userIds: string[]) => Promise<SubscriptionRow[]>;
  listSimCards: (userIds: string[]) => Promise<SimCardWithCarrierRow[]>;
  claimSlot: (input: ClaimNotificationSlotInput) => Promise<NotificationLogRow | null>;
  updateLog: (
    logId: string,
    patch: {
      status: NotificationLogStatus;
      expo_ticket_id?: string | null;
      error_message?: string | null;
      sent_at?: string | null;
    },
  ) => Promise<void>;
  listSentLogs: () => Promise<NotificationLogRow[]>;
  deactivateDevices: (deviceIds: string[]) => Promise<number>;
  sendPush: (messages: ExpoPushMessage[]) => Promise<ExpoPushTicket[]>;
  getReceipts: (ticketIds: string[]) => Promise<Record<string, ExpoPushReceipt>>;
}

function isWithinDispatchWindow(
  deadlineMs: number,
  offsetMinutes: number,
  nowMs: number,
  windowMinutes: number,
): boolean {
  const triggerAtMs = deadlineMs - offsetMinutes * MS_PER_MINUTE;
  const windowStartMs = nowMs - windowMinutes * MS_PER_MINUTE;
  return triggerAtMs <= nowMs && triggerAtMs > windowStartMs;
}

function formatOffsetLabel(offsetMinutes: number): string {
  if (offsetMinutes >= 1440 && offsetMinutes % 1440 === 0) {
    const days = offsetMinutes / 1440;
    return days === 1 ? '1 day' : `${days} days`;
  }
  if (offsetMinutes >= 60 && offsetMinutes % 60 === 0) {
    const hours = offsetMinutes / 60;
    return hours === 1 ? '1 hour' : `${hours} hours`;
  }
  return offsetMinutes === 0 ? 'now' : `${offsetMinutes} min`;
}

export function collectDueNotificationCandidates(params: {
  devices: DeviceRow[];
  profiles: ProfileRow[];
  subscriptions: SubscriptionRow[];
  simCards: SimCardWithCarrierRow[];
  now: Date;
  windowMinutes: number;
}): NotificationCandidate[] {
  const { devices, profiles, subscriptions, simCards, now, windowMinutes } = params;
  const nowMs = now.getTime();

  const devicesByUser = new Map<string, DeviceRow[]>();
  for (const device of devices) {
    const list = devicesByUser.get(device.user_id) ?? [];
    list.push(device);
    devicesByUser.set(device.user_id, list);
  }

  const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
  const candidates: NotificationCandidate[] = [];

  for (const sub of subscriptions) {
    const userDevices = devicesByUser.get(sub.user_id);
    const profile = profileMap.get(sub.user_id);
    if (!userDevices || userDevices.length === 0 || !profile) {
      continue;
    }

    const isTrial = sub.status === 'trial';
    const deadlineIso = isTrial && sub.trial_ends_at ? sub.trial_ends_at : sub.next_due_at;
    const deadlineMs = Date.parse(deadlineIso);
    const offsets = sub.custom_reminder_offsets_min ?? profile.default_reminder_offsets_min;

    for (const offset of offsets) {
      if (!isWithinDispatchWindow(deadlineMs, offset, nowMs, windowMinutes)) {
        continue;
      }

      const when = formatOffsetLabel(offset);
      const isStopCharge = isTrial || sub.deadline_mode === 'auto_renew';
      const title = isTrial
        ? `Free trial ending soon: ${sub.title}`
        : isStopCharge
          ? `Upcoming renewal: ${sub.title}`
          : `Expiring soon: ${sub.title}`;
      const body = isStopCharge
        ? `Cancel within ${when} to avoid an automatic charge.`
        : `Top up within ${when} to keep service active.`;

      for (const device of userDevices) {
        candidates.push({
          user_id: sub.user_id,
          device_id: device.id,
          expo_push_token: device.expo_push_token,
          entity_type: isTrial ? 'trial' : 'subscription',
          entity_id: sub.id,
          offset_minutes: offset,
          target_deadline_at: deadlineIso,
          title,
          body,
        });
      }
    }
  }

  for (const sim of simCards) {
    const userDevices = devicesByUser.get(sim.user_id);
    const profile = profileMap.get(sim.user_id);
    if (!userDevices || userDevices.length === 0 || !profile) {
      continue;
    }

    const computed = computeSimDeadlines(sim);
    const simDeadlines: Array<{ type: NotificationEntityType; iso: string | null; label: string }> =
      [
        { type: 'sim_load', iso: computed.load_expires_at, label: 'regular prepaid load' },
        {
          type: 'sim_deactivation',
          iso: computed.sim_deactivation_at,
          label: sim.is_primary_otp ? 'primary OTP SIM' : 'prepaid SIM',
        },
      ];

    for (const deadline of simDeadlines) {
      if (!deadline.iso) {
        continue;
      }
      const deadlineMs = Date.parse(deadline.iso);
      for (const offset of profile.default_reminder_offsets_min) {
        if (!isWithinDispatchWindow(deadlineMs, offset, nowMs, windowMinutes)) {
          continue;
        }
        const when = formatOffsetLabel(offset);
        for (const device of userDevices) {
          candidates.push({
            user_id: sim.user_id,
            device_id: device.id,
            expo_push_token: device.expo_push_token,
            entity_type: deadline.type,
            entity_id: sim.id,
            offset_minutes: offset,
            target_deadline_at: deadline.iso,
            title: `${sim.label} — Keep-Alive Alert`,
            body: `Your ${deadline.label} deadline is in ${when}. Top up via your carrier to avoid loss.`,
          });
        }
      }
    }
  }

  return candidates;
}

export async function runDispatchNotifications(
  deps: NotificationJobDeps,
  options: { now?: Date; windowMinutes: number },
): Promise<DispatchNotificationsResult> {
  const now = options.now ?? new Date();
  const activeDevices = await deps.listActiveDevices();
  const userIds = Array.from(new Set(activeDevices.map((d) => d.user_id)));

  if (userIds.length === 0) {
    return {
      candidates_evaluated: 0,
      claimed_count: 0,
      skipped_duplicates: 0,
      sent_count: 0,
      failed_count: 0,
      deactivated_devices: 0,
    };
  }

  const [profiles, subscriptions, simCards] = await Promise.all([
    deps.listProfiles(userIds),
    deps.listSubscriptions(userIds),
    deps.listSimCards(userIds),
  ]);

  const candidates = collectDueNotificationCandidates({
    devices: activeDevices,
    profiles,
    subscriptions,
    simCards,
    now,
    windowMinutes: options.windowMinutes,
  });

  const claimedEntries: Array<{ candidate: NotificationCandidate; log: NotificationLogRow }> = [];
  let skippedDuplicates = 0;

  for (const candidate of candidates) {
    const claimed = await deps.claimSlot({
      user_id: candidate.user_id,
      device_id: candidate.device_id,
      entity_type: candidate.entity_type,
      entity_id: candidate.entity_id,
      offset_minutes: candidate.offset_minutes,
      target_deadline_at: candidate.target_deadline_at,
    });

    if (!claimed) {
      skippedDuplicates += 1;
      continue;
    }
    claimedEntries.push({ candidate, log: claimed });
  }

  if (claimedEntries.length === 0) {
    return {
      candidates_evaluated: candidates.length,
      claimed_count: 0,
      skipped_duplicates: skippedDuplicates,
      sent_count: 0,
      failed_count: 0,
      deactivated_devices: 0,
    };
  }

  const pushMessages: ExpoPushMessage[] = claimedEntries.map(({ candidate }) => ({
    to: candidate.expo_push_token,
    title: candidate.title,
    body: candidate.body,
    sound: 'default',
    data: {
      entity_type: candidate.entity_type,
      entity_id: candidate.entity_id,
      target_deadline_at: candidate.target_deadline_at,
    },
  }));

  const tickets = await deps.sendPush(pushMessages);
  const invalidDeviceIds = new Set<string>();
  const sentAtIso = now.toISOString();
  let sentCount = 0;
  let failedCount = 0;

  for (let idx = 0; idx < claimedEntries.length; idx += 1) {
    const entry = claimedEntries[idx]!;
    const ticket = tickets[idx];

    if (!ticket) {
      failedCount += 1;
      await deps.updateLog(entry.log.id, {
        status: 'failed',
        error_message: 'Missing Expo push ticket in response',
      });
      continue;
    }

    if (ticket.status === 'ok') {
      sentCount += 1;
      await deps.updateLog(entry.log.id, {
        status: 'sent',
        expo_ticket_id: ticket.id,
        sent_at: sentAtIso,
      });
      continue;
    }

    failedCount += 1;
    const isUnregistered = ticket.details?.error === 'DeviceNotRegistered';
    if (isUnregistered) {
      invalidDeviceIds.add(entry.candidate.device_id);
    }

    await deps.updateLog(entry.log.id, {
      status: isUnregistered ? 'token_invalid' : 'failed',
      error_message: ticket.message,
    });
  }

  const deactivatedDevices = await deps.deactivateDevices(Array.from(invalidDeviceIds));

  return {
    candidates_evaluated: candidates.length,
    claimed_count: claimedEntries.length,
    skipped_duplicates: skippedDuplicates,
    sent_count: sentCount,
    failed_count: failedCount,
    deactivated_devices: deactivatedDevices,
  };
}

export async function runCheckPushReceipts(deps: NotificationJobDeps): Promise<CheckReceiptsResult> {
  const sentLogs = await deps.listSentLogs();
  const ticketIds = sentLogs
    .map((log) => log.expo_ticket_id)
    .filter((id): id is string => typeof id === 'string' && id.length > 0);

  if (ticketIds.length === 0) {
    return { checked_count: 0, ok_count: 0, failed_count: 0, deactivated_devices: 0 };
  }

  const receipts = await deps.getReceipts(ticketIds);
  const invalidDeviceIds = new Set<string>();
  let checkedCount = 0;
  let okCount = 0;
  let failedCount = 0;

  for (const log of sentLogs) {
    const ticketId = log.expo_ticket_id;
    if (!ticketId) {
      continue;
    }
    const receipt = receipts[ticketId];
    if (!receipt) {
      continue;
    }

    checkedCount += 1;
    if (receipt.status === 'ok') {
      okCount += 1;
      await deps.updateLog(log.id, { status: 'sent', expo_ticket_id: null });
      continue;
    }

    failedCount += 1;
    const isUnregistered = receipt.details?.error === 'DeviceNotRegistered';
    if (isUnregistered && log.device_id) {
      invalidDeviceIds.add(log.device_id);
    }

    await deps.updateLog(log.id, {
      status: isUnregistered ? 'token_invalid' : 'failed',
      expo_ticket_id: null,
      error_message: receipt.message,
    });
  }

  const deactivatedDevices = await deps.deactivateDevices(Array.from(invalidDeviceIds));

  return {
    checked_count: checkedCount,
    ok_count: okCount,
    failed_count: failedCount,
    deactivated_devices: deactivatedDevices,
  };
}

async function claimNotificationSlot(
  serviceSupabase: SupabaseClient,
  input: ClaimNotificationSlotInput,
): Promise<NotificationLogRow | null> {
  const { data, error } = await serviceSupabase
    .from('notification_logs')
    .insert({
      user_id: input.user_id,
      device_id: input.device_id,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      offset_minutes: input.offset_minutes,
      target_deadline_at: input.target_deadline_at,
      status: 'pending',
    })
    .select(LOG_COLUMNS)
    .single();

  if (error) {
    // Unique constraint violation means this reminder slot was already claimed/sent.
    if (error.code === '23505') {
      return null;
    }
    throw error;
  }

  return data as NotificationLogRow;
}

export function createNotificationJobDeps(
  serviceSupabase: SupabaseClient,
  expoOptions: ExpoPushClientOptions,
): NotificationJobDeps {
  return {
    listActiveDevices: () => listAllActiveDevices(serviceSupabase),
    listProfiles: (userIds) => listProfilesByIds(serviceSupabase, userIds),
    listSubscriptions: (userIds) => listTrackableSubscriptionsByUserIds(serviceSupabase, userIds),
    listSimCards: (userIds) => listSimCardsByUserIds(serviceSupabase, userIds),
    claimSlot: (input) => claimNotificationSlot(serviceSupabase, input),
    updateLog: (logId, patch) =>
      unwrapVoidQuery(serviceSupabase.from('notification_logs').update(patch).eq('id', logId)),
    listSentLogs: async () =>
      (await unwrapListQuery(
        serviceSupabase
          .from('notification_logs')
          .select(LOG_COLUMNS)
          .eq('status', 'sent')
          .not('expo_ticket_id', 'is', null)
          .order('sent_at', { ascending: true })
          .limit(600),
      )) as NotificationLogRow[],
    deactivateDevices: (deviceIds) => deactivateDevicesByIds(serviceSupabase, deviceIds),
    sendPush: (messages) => sendExpoPushMessages(messages, expoOptions),
    getReceipts: (ticketIds) => fetchExpoPushReceipts(ticketIds, expoOptions),
  };
}
