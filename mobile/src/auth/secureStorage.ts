import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// expo-secure-store enforces a ~2,048-byte value limit on several devices;
// Supabase session JSON regularly exceeds that, so we split values into safe chunks.
const CHUNK_SIZE = 1_800;

function getWebStorage(): Storage | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeKey(rawKey: string): string {
  return rawKey.replace(/[^A-Za-z0-9._-]/g, '_');
}

function countKey(baseKey: string): string {
  return `${baseKey}.__chunks`;
}

function chunkKey(baseKey: string, index: number): string {
  return `${baseKey}.__c${index}`;
}

async function deleteChunks(baseKey: string, count: number): Promise<void> {
  const deletions: Array<Promise<void>> = [];
  for (let i = 0; i < count; i += 1) {
    deletions.push(SecureStore.deleteItemAsync(chunkKey(baseKey, i)));
  }
  await Promise.all(deletions);
}

export const chunkedSecureStorage = {
  async getItem(key: string): Promise<string | null> {
    const webStorage = getWebStorage();
    if (webStorage) {
      return webStorage.getItem(key);
    }

    const safeKey = sanitizeKey(key);
    const rawCount = await SecureStore.getItemAsync(countKey(safeKey));

    if (rawCount === null) {
      return SecureStore.getItemAsync(safeKey);
    }

    const totalChunks = Number.parseInt(rawCount, 10);
    if (!Number.isInteger(totalChunks) || totalChunks <= 0) {
      return null;
    }

    const parts: string[] = [];
    for (let i = 0; i < totalChunks; i += 1) {
      const part = await SecureStore.getItemAsync(chunkKey(safeKey, i));
      if (part === null) {
        // Incomplete chunk set — treat session as corrupted/missing rather than returning partial JSON.
        return null;
      }
      parts.push(part);
    }

    return parts.join('');
  },

  async setItem(key: string, value: string): Promise<void> {
    const webStorage = getWebStorage();
    if (webStorage) {
      webStorage.setItem(key, value);
      return;
    }

    const safeKey = sanitizeKey(key);
    const prevRawCount = await SecureStore.getItemAsync(countKey(safeKey));
    const prevCount = prevRawCount ? Number.parseInt(prevRawCount, 10) : 0;

    const chunks: string[] = [];
    for (let offset = 0; offset < value.length; offset += CHUNK_SIZE) {
      chunks.push(value.slice(offset, offset + CHUNK_SIZE));
    }

    // Write new chunks first before updating chunk count so reads stay consistent.
    for (let i = 0; i < chunks.length; i += 1) {
      const chunk = chunks[i];
      if (chunk !== undefined) {
        await SecureStore.setItemAsync(chunkKey(safeKey, i), chunk);
      }
    }

    await SecureStore.setItemAsync(countKey(safeKey), String(chunks.length));

    // Clean up any leftover chunks from a previously larger session payload.
    if (Number.isInteger(prevCount) && prevCount > chunks.length) {
      const staleDeletions: Array<Promise<void>> = [];
      for (let i = chunks.length; i < prevCount; i += 1) {
        staleDeletions.push(SecureStore.deleteItemAsync(chunkKey(safeKey, i)));
      }
      await Promise.all(staleDeletions);
    }

    // Remove legacy single-key value if one existed.
    await SecureStore.deleteItemAsync(safeKey);
  },

  async removeItem(key: string): Promise<void> {
    const webStorage = getWebStorage();
    if (webStorage) {
      webStorage.removeItem(key);
      return;
    }

    const safeKey = sanitizeKey(key);
    const prevRawCount = await SecureStore.getItemAsync(countKey(safeKey));
    const prevCount = prevRawCount ? Number.parseInt(prevRawCount, 10) : 0;

    if (Number.isInteger(prevCount) && prevCount > 0) {
      await deleteChunks(safeKey, prevCount);
    }

    await Promise.all([
      SecureStore.deleteItemAsync(countKey(safeKey)),
      SecureStore.deleteItemAsync(safeKey),
    ]);
  },
};
