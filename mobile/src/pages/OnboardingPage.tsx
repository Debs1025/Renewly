import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getReadableErrorMessage } from '../api/client';
import {
  useBootstrapQuery,
  useProfileQuery,
  useUpdateProfileMutation,
} from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { PaydayScheduleEditor } from '../components/PaydayScheduleEditor';
import { PickerSheet } from '../components/PickerSheet';
import { ReminderOffsetsPicker } from '../components/ReminderOffsetsPicker';
import { ErrorState, LoadingState } from '../components/ScreenState';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import {
  updateProfileBodySchema,
  type PaydaySchedule,
} from '../types/api';
import { getDeviceTimezone } from '../utils/formatting';

export function OnboardingPage() {
  const { colors, spacing, fontSize, radius } = useTheme();
  const { registerPushDevice, signOut } = useAuth();

  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();
  const updateProfile = useUpdateProfileMutation();

  const [displayName, setDisplayName] = useState('');
  const [baseCurrency, setBaseCurrency] = useState<string | null>(null);
  const [timezone, setTimezone] = useState(getDeviceTimezone());
  const [paydaySchedule, setPaydaySchedule] = useState<PaydaySchedule>({
    type: 'semi_monthly',
    days: [15, 30],
  });
  const [reminderOffsets, setReminderOffsets] = useState<number[]>([4320, 1440]);
  const [pushStatusNote, setPushStatusNote] = useState<string | null>(null);
  const [requestingPush, setRequestingPush] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const profile = profileQuery.data;
    if (profile) {
      if (profile.display_name) setDisplayName(profile.display_name);
      if (profile.base_currency_code) setBaseCurrency(profile.base_currency_code);
      if (profile.timezone) setTimezone(profile.timezone);
      if (profile.payday_schedule) setPaydaySchedule(profile.payday_schedule);
      if (profile.default_reminder_offsets_min.length > 0) {
        setReminderOffsets(profile.default_reminder_offsets_min);
      }
    }
  }, [profileQuery.data]);

  useEffect(() => {
    if (!baseCurrency && bootstrapQuery.data?.currencies.length) {
      const firstCurrency = bootstrapQuery.data.currencies[0];
      if (firstCurrency) {
        setBaseCurrency(firstCurrency.code);
      }
    }
  }, [baseCurrency, bootstrapQuery.data?.currencies]);

  const currencyOptions = useMemo(
    () =>
      (bootstrapQuery.data?.currencies ?? []).map((currency) => ({
        value: currency.code,
        label: `${currency.code} (${currency.symbol})`,
        subtitle: currency.name,
      })),
    [bootstrapQuery.data?.currencies],
  );

  if (bootstrapQuery.isLoading || profileQuery.isLoading) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading Renewly configuration..." />
      </SafeAreaView>
    );
  }

  if (bootstrapQuery.isError || profileQuery.isError || !bootstrapQuery.data) {
    const message = getReadableErrorMessage(bootstrapQuery.error ?? profileQuery.error);
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not start setup"
          message={message}
          onRetry={() => {
            void bootstrapQuery.refetch();
            void profileQuery.refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  const handleEnableNotifications = async () => {
    setRequestingPush(true);
    const result = await registerPushDevice();
    setRequestingPush(false);

    if (result.status === 'registered') {
      setPushStatusNote('Reminders enabled and this device is registered for push alerts.');
    } else {
      setPushStatusNote(result.reason);
    }
  };

  const handleCompleteOnboarding = async () => {
    setFormError(null);
    const payload = {
      display_name: displayName.trim().length > 0 ? displayName.trim() : null,
      base_currency_code: baseCurrency ?? undefined,
      timezone: timezone.trim(),
      payday_schedule: paydaySchedule,
      default_reminder_offsets_min: reminderOffsets,
      mark_onboarding_complete: true,
    };

    const parsed = updateProfileBodySchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please review your setup details.');
      return;
    }

    try {
      await updateProfile.mutateAsync(parsed.data);
      // Best-effort device push registration after profile completes (skipped safely in Expo Go / simulator).
      void registerPushDevice();
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary, fontSize: fontSize.xxl }]}>
              Set up Renewly
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }}>
              Tell us your currency, timezone, and payday cutoff so your countdown timeline and burn
              forecast stay accurate.
            </Text>
          </View>

          <Card style={{ gap: spacing.md }}>
            <TextField
              label="Display name (optional)"
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="e.g. Alex"
            />

            <PickerSheet
              label="Base currency"
              placeholder="Select currency"
              selectedValue={baseCurrency}
              options={currencyOptions}
              onSelect={setBaseCurrency}
              searchable
              helperText="All dashboard totals and payday cutoffs convert into this currency."
            />

            <TextField
              label="Timezone (IANA)"
              value={timezone}
              onChangeText={setTimezone}
              placeholder="Asia/Manila"
              autoCapitalize="none"
              helperText="Auto-detected from your device. Used to compute midnight cutoffs and days remaining."
            />
          </Card>

          <Card style={{ gap: spacing.md }}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
              Payday / allowance schedule
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18 }}>
              Renewly totals every charge and prepaid expiry due before your next payday cutoff.
            </Text>
            <PaydayScheduleEditor value={paydaySchedule} onChange={setPaydaySchedule} />
          </Card>

          <Card style={{ gap: spacing.md }}>
            <View style={styles.softPromptHeader}>
              <Ionicons name="notifications-outline" size={20} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
                Deadline reminders
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.xs, lineHeight: 18 }}>
              Get notified before an unwanted auto-renew bills you, a short-cycle promo forfeits
              rollover data, or your primary OTP SIM hits inactivity cutoff.
            </Text>

            <ReminderOffsetsPicker
              selectedOffsets={reminderOffsets}
              onChange={setReminderOffsets}
            />

            <Button
              label="Allow Deadline Notifications"
              icon="notifications-outline"
              variant="secondary"
              loading={requestingPush}
              onPress={() => void handleEnableNotifications()}
            />

            {pushStatusNote ? (
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 17 }}>
                {pushStatusNote}
              </Text>
            ) : null}
          </Card>

          {formError ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.status.urgent.background,
                  borderColor: colors.status.urgent.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                },
              ]}
            >
              <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>
                {formError}
              </Text>
            </View>
          ) : null}

          <Button
            label="Finish Setup"
            icon="arrow-forward"
            loading={updateProfile.isPending}
            onPress={() => void handleCompleteOnboarding()}
          />

          <Button
            label="Sign out"
            variant="ghost"
            compact
            onPress={() => void signOut()}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    gap: 6,
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  softPromptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  errorBanner: {
    borderWidth: 1,
  },
});
