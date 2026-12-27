import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const DEVICE_INSTALL_ID_KEY = 'renewly.device_install_id';

let cachedDeviceInstallId: string | null = null;

/**
 * Returns a persistent, privacy-safe installation UUID stored in SecureStore.
 * Used to register and deactivate this specific device's Expo push token without
 * affecting the user's other signed-in devices.
 */
export async function getOrCreateDeviceInstallId(): Promise<string> {
  if (cachedDeviceInstallId) {
    return cachedDeviceInstallId;
  }

  try {
    const existing = await SecureStore.getItemAsync(DEVICE_INSTALL_ID_KEY);
    if (existing && existing.length >= 4) {
      cachedDeviceInstallId = existing;
      return existing;
    }
  } catch {
    // Fall through to generate a fresh UUID if SecureStore is unavailable.
  }

  const generated = Crypto.randomUUID();
  cachedDeviceInstallId = generated;

  try {
    await SecureStore.setItemAsync(DEVICE_INSTALL_ID_KEY, generated);
  } catch {
    // Keep in-memory UUID for the current session if persistence fails.
  }

  return generated;
}
