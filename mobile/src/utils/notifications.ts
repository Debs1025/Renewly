import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { env } from './env';
import type { NotificationTarget } from './store';

export const ANDROID_REMINDERS_CHANNEL_ID = 'renewly-deadlines';

export type PushRegistrationStatus =
  | { status: 'registered'; token: string; platform: 'ios' | 'android'; appVersion: string | null }
  | { status: 'skipped'; reason: string }
  | { status: 'denied'; reason: string }
  | { status: 'error'; reason: string };

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export function isRunningInExpoGo(): boolean {
  return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
}

export async function ensureAndroidNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  await Notifications.setNotificationChannelAsync(ANDROID_REMINDERS_CHANNEL_ID, {
    name: 'Deadline Reminders',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 200, 150, 200],
    lightColor: '#10B981',
    sound: 'default',
  });
}

export async function getNotificationPermissionStatus(): Promise<Notifications.PermissionStatus> {
  if (Platform.OS === 'web') {
    return Notifications.PermissionStatus.UNDETERMINED;
  }
  const settings = await Notifications.getPermissionsAsync();
  return settings.status;
}

/**
 * Requests notification permission (if needed) and obtains an Expo push token.
 * Safely guards simulators, web, and Expo Go where remote push tokens are unsupported.
 */
export async function requestAndFetchExpoPushToken(): Promise<PushRegistrationStatus> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') {
    return {
      status: 'skipped',
      reason: 'Push notifications are only supported on iOS and Android devices.',
    };
  }

  if (!Device.isDevice) {
    return {
      status: 'skipped',
      reason: 'Simulators cannot receive remote push notifications. Test on a physical device.',
    };
  }

  if (isRunningInExpoGo()) {
    return {
      status: 'skipped',
      reason:
        'Remote push tokens require a development build (eas build --profile development), not Expo Go.',
    };
  }

  try {
    await ensureAndroidNotificationChannel();

    const current = await Notifications.getPermissionsAsync();
    let finalStatus = current.status;

    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }

    if (finalStatus !== 'granted') {
      return {
        status: 'denied',
        reason: 'Notifications are disabled. Enable them in system settings to receive alerts.',
      };
    }

    const projectId =
      env.EXPO_PUBLIC_EAS_PROJECT_ID ??
      Constants.easConfig?.projectId ??
      (Constants.expoConfig?.extra?.['eas'] as { projectId?: string } | undefined)?.projectId;

    if (!projectId) {
      return {
        status: 'skipped',
        reason:
          'Set EXPO_PUBLIC_EAS_PROJECT_ID in /mobile/.env to register push tokens with Expo.',
      };
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    return {
      status: 'registered',
      token: tokenResponse.data,
      platform: Platform.OS,
      appVersion: Constants.expoConfig?.version ?? null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to fetch Expo push token.';
    return { status: 'error', reason: message };
  }
}

/**
 * Parses tap payload from Expo push notifications. Supports both backend snake_case
 * keys (entity_type/entity_id) and camelCase keys (entityType/entityId).
 */
export function parseNotificationTarget(
  data: Record<string, unknown> | undefined,
): NotificationTarget | null {
  if (!data) {
    return null;
  }

  const rawType = data['entity_type'] ?? data['entityType'];
  const rawId = data['entity_id'] ?? data['entityId'];

  if (typeof rawType !== 'string' || typeof rawId !== 'string' || rawId.trim().length === 0) {
    return null;
  }

  if (rawType === 'subscription' || rawType === 'trial') {
    return { targetScreen: 'SubscriptionDetail', entityId: rawId };
  }

  if (rawType === 'sim_load' || rawType === 'sim_deactivation' || rawType === 'sim_card') {
    return { targetScreen: 'SimDetail', entityId: rawId };
  }

  return null;
}
