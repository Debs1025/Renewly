import * as Linking from 'expo-linking';
import { Alert } from 'react-native';

const BLOCKED_SCHEMES = new Set(['javascript', 'data', 'file', 'vbscript']);

function isSafeExternalUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(trimmed);
  if (!schemeMatch || !schemeMatch[1]) {
    return false;
  }

  const scheme = schemeMatch[1].toLowerCase();
  if (BLOCKED_SCHEMES.has(scheme)) {
    return false;
  }

  return true;
}

/**
 * Safely opens provider management pages or carrier app deep links.
 * Verifies the URL scheme and checks Linking.canOpenURL before opening.
 */
export async function openSafeExternalUrl(
  url: string | null | undefined,
  fallbackLabel = 'this link',
): Promise<boolean> {
  if (!url || !isSafeExternalUrl(url)) {
    Alert.alert('Unavailable Link', `Could not open ${fallbackLabel} because the URL is invalid.`);
    return false;
  }

  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert(
        'App Not Available',
        `Unable to open ${fallbackLabel} on this device. Check that the required app or browser is installed.`,
      );
      return false;
    }

    await Linking.openURL(url);
    return true;
  } catch {
    Alert.alert(
      'Could Not Open Link',
      `Something went wrong while opening ${fallbackLabel}. Please try again.`,
    );
    return false;
  }
}
