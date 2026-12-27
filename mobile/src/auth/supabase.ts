import { createClient } from '@supabase/supabase-js';
import { AppState, type AppStateStatus } from 'react-native';
import { env } from '../utils/env';
import { chunkedSecureStorage } from './secureStorage';

export const supabase = createClient(
  env.EXPO_PUBLIC_SUPABASE_URL,
  env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  {
    auth: {
      storage: chunkedSecureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

let isAppStateListenerAttached = false;

/**
 * Keeps Supabase JWT auto-refresh active only while the app is in the foreground,
 * preventing unnecessary background timer wakes on mobile devices.
 */
export function attachSupabaseAutoRefresh(): void {
  if (isAppStateListenerAttached) {
    return;
  }
  isAppStateListenerAttached = true;

  const handleStateChange = (state: AppStateStatus | string | null | undefined) => {
    if (state === 'active') {
      void supabase.auth.startAutoRefresh();
    } else {
      void supabase.auth.stopAutoRefresh();
    }
  };

  handleStateChange(AppState.currentState);
  AppState.addEventListener('change', handleStateChange);
}
