import type { Session, User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api/endpoints';
import { getOrCreateDeviceInstallId } from '../utils/device';
import {
  requestAndFetchExpoPushToken,
  type PushRegistrationStatus,
} from '../utils/notifications';
import { attachSupabaseAutoRefresh, supabase } from './supabase';

interface AuthActionResult {
  error: string | null;
  requiresEmailConfirmation?: boolean;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isAuthReady: boolean;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (email: string, password: string) => Promise<AuthActionResult>;
  signOut: () => Promise<void>;
  registerPushDevice: () => Promise<PushRegistrationStatus>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    attachSupabaseAutoRefresh();

    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data.session ?? null);
        setIsAuthReady(true);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (!nextSession) {
        queryClient.clear();
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [queryClient]);

  const signIn = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? error.message : null };
  }, []);

  const signUp = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      return { error: error.message };
    }
    return {
      error: null,
      requiresEmailConfirmation: !data.session,
    };
  }, []);

  const registerPushDevice = useCallback(async (): Promise<PushRegistrationStatus> => {
    const result = await requestAndFetchExpoPushToken();
    if (result.status !== 'registered') {
      return result;
    }

    try {
      const deviceInstallId = await getOrCreateDeviceInstallId();
      await api.registerDevice({
        device_install_id: deviceInstallId,
        expo_push_token: result.token,
        platform: result.platform,
        app_version: result.appVersion,
      });
      return result;
    } catch (err) {
      return {
        status: 'error',
        reason: err instanceof Error ? err.message : 'Failed to register device with Renewly API.',
      };
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      const deviceInstallId = await getOrCreateDeviceInstallId();
      await api.deactivateDevice(deviceInstallId);
    } catch {
      // Never block sign-out if the device was never registered or the network is offline.
    } finally {
      queryClient.clear();
      await supabase.auth.signOut().catch(() => undefined);
    }
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthReady,
      signIn,
      signUp,
      signOut,
      registerPushDevice,
    }),
    [session, isAuthReady, signIn, signUp, signOut, registerPushDevice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
