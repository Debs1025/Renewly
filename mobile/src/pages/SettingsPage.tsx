import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MainStackParamList } from '../AppNavigator';
import { getReadableErrorMessage } from '../api/client';
import {
  useBootstrapQuery,
  useProfileQuery,
  useUpdateProfileMutation,
} from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { PaydayScheduleEditor } from '../components/PaydayScheduleEditor';
import { PickerSheet } from '../components/PickerSheet';
import { ReminderOffsetsPicker } from '../components/ReminderOffsetsPicker';
import { ErrorState, LoadingState } from '../components/ScreenState';
import { SectionHeading } from '../components/SectionDivider';
import { TextField } from '../components/TextField';
import { cardShadow, type ThemePreference } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import {
  type PaydaySchedule,
  updateProfileBodySchema,
} from '../types/api';
import { formatPaydaySchedule } from '../utils/formatting';
import { getNotificationPermissionStatus } from '../utils/notifications';

type Props = NativeStackScreenProps<MainStackParamList, 'Settings'>;

const THEME_OPTIONS: ReadonlyArray<{
  value: ThemePreference;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { value: 'system', label: 'System', icon: 'phone-portrait-outline' },
  { value: 'light', label: 'Light', icon: 'sunny-outline' },
  { value: 'dark', label: 'Dark', icon: 'moon-outline' },
];

function getCompactPaydayLabel(schedule: PaydaySchedule): string {
  switch (schedule.type) {
    case 'semi_monthly':
      return `${schedule.days[0]} & ${schedule.days[1]}`;
    case 'monthly':
      return `Day ${schedule.day}`;
    case 'weekly': {
      const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
      return shortDays[schedule.day_of_week] ?? 'Weekly';
    }
    case 'every_n_days':
      return `Every ${schedule.interval_days}d`;
  }
}

export function SettingsPage({ route, navigation }: Props) {
  const { colors, isDark, spacing, fontSize, radius, preference, setPreference } = useTheme();
  const insets = useSafeAreaInsets();
  const { user, signOut, registerPushDevice } = useAuth();

  const [activeTab, setActiveTab] = useState<'profile' | 'settings'>(
    route.params?.initialTab ?? 'profile',
  );

  useEffect(() => {
    if (route.params?.initialTab) {
      setActiveTab(route.params.initialTab);
    }
  }, [route.params?.initialTab]);

  const profileQuery = useProfileQuery();
  const bootstrapQuery = useBootstrapQuery();
  const updateProfileMutation = useUpdateProfileMutation();

  const [editingProfile, setEditingProfile] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [baseCurrency, setBaseCurrency] = useState<string | null>(null);
  const [timezone, setTimezone] = useState('');
  const [paydaySchedule, setPaydaySchedule] = useState<PaydaySchedule>({
    type: 'semi_monthly',
    days: [15, 30],
  });
  const [reminderOffsets, setReminderOffsets] = useState<number[]>([4320, 1440]);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [permissionStatus, setPermissionStatus] = useState<string>('checking');
  const [pushMessage, setPushMessage] = useState<string | null>(null);
  const [registeringPush, setRegisteringPush] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const profile = profileQuery.data;
    if (!profile) {
      return;
    }
    setDisplayName(profile.display_name ?? '');
    setBaseCurrency(profile.base_currency_code);
    setTimezone(profile.timezone);
    setPaydaySchedule(profile.payday_schedule);
    setReminderOffsets(profile.default_reminder_offsets_min);
  }, [profileQuery.data]);

  useEffect(() => {
    void getNotificationPermissionStatus()
      .then((status) => setPermissionStatus(status))
      .catch(() => setPermissionStatus('undetermined'));
  }, []);

  const currencyOptions = useMemo(
    () =>
      (bootstrapQuery.data?.currencies ?? []).map((currency) => ({
        value: currency.code,
        label: `${currency.code} (${currency.symbol})`,
        subtitle: currency.name,
      })),
    [bootstrapQuery.data?.currencies],
  );

  const handleSaveProfile = async () => {
    setSaveError(null);
    setSaveMessage(null);

    const payload = {
      display_name: displayName.trim().length > 0 ? displayName.trim() : null,
      base_currency_code: baseCurrency ?? undefined,
      timezone: timezone.trim(),
      payday_schedule: paydaySchedule,
      default_reminder_offsets_min: reminderOffsets,
    };

    const parsed = updateProfileBodySchema.safeParse(payload);
    if (!parsed.success) {
      setSaveError(parsed.error.issues[0]?.message ?? 'Please verify your inputs.');
      return;
    }

    try {
      await updateProfileMutation.mutateAsync(parsed.data);
      setSaveMessage('Saved cleanly.');
    } catch (err) {
      setSaveError(getReadableErrorMessage(err));
    }
  };

  const handleRetryPush = async () => {
    setRegisteringPush(true);
    setPushMessage(null);
    const result = await registerPushDevice();
    setRegisteringPush(false);

    if (result.status === 'registered') {
      setPermissionStatus('granted');
      setPushMessage('Push alerts are active for this device.');
    } else {
      setPushMessage(result.reason);
      void getNotificationPermissionStatus().then(setPermissionStatus).catch(() => undefined);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      'Sign out of Renewly?',
      'This deactivates push alerts for this device only. Your other signed-in devices stay active.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => {
            setSigningOut(true);
            void signOut().finally(() => setSigningOut(false));
          },
        },
      ],
    );
  };

  if (profileQuery.isLoading && !profileQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading account..." />
      </SafeAreaView>
    );
  }

  if (profileQuery.isError && !profileQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load account"
          message={getReadableErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const resolvedName = displayName.trim() || 'Renewly Member';
  const initials = (displayName.trim() || user?.email || 'R').slice(0, 1).toUpperCase();
  const isAlertsActive = permissionStatus === 'granted';

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: spacing.xxxl + 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Curved Deep Forest Emerald Canopy with Back + Profile/Settings Switcher */}
          <View
            style={[
              styles.canopy,
              {
                backgroundColor: colors.heroBackground,
                paddingTop: Math.max(insets.top, 16) + spacing.sm,
                paddingHorizontal: spacing.xl,
                paddingBottom: activeTab === 'profile' ? 62 : spacing.xl + 4,
                borderBottomLeftRadius: radius.canopy,
                borderBottomRightRadius: radius.canopy,
              },
            ]}
          >
            <View
              pointerEvents="none"
              style={[styles.canopyOrbTop, { backgroundColor: colors.heroOrb }]}
            />

            {/* Top Bar: Back Button + Profile / Settings Segmented Pill */}
            <View style={styles.topNavRow}>
              <Pressable
                accessibilityLabel="Back"
                onPress={() => navigation.goBack()}
                style={[
                  styles.backBtn,
                  { backgroundColor: colors.heroSurface, borderRadius: radius.pill },
                ]}
              >
                <Ionicons name="arrow-back" size={20} color={colors.heroText} />
              </Pressable>

              <View
                style={[
                  styles.modePillBar,
                  { backgroundColor: colors.heroSurface, borderRadius: radius.pill, padding: 3 },
                ]}
              >
                <Pressable
                  onPress={() => setActiveTab('profile')}
                  style={[
                    styles.modePillBtn,
                    {
                      backgroundColor:
                        activeTab === 'profile' ? colors.brandEmerald : 'transparent',
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Ionicons
                    name="person"
                    size={14}
                    color={activeTab === 'profile' ? colors.textInverse : colors.heroTextMuted}
                  />
                  <Text
                    style={{
                      color: activeTab === 'profile' ? colors.textInverse : colors.heroTextMuted,
                      fontSize: fontSize.xs,
                      fontWeight: '800',
                    }}
                  >
                    Profile
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setActiveTab('settings')}
                  style={[
                    styles.modePillBtn,
                    {
                      backgroundColor:
                        activeTab === 'settings' ? colors.brandEmerald : 'transparent',
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Ionicons
                    name="settings"
                    size={14}
                    color={activeTab === 'settings' ? colors.textInverse : colors.heroTextMuted}
                  />
                  <Text
                    style={{
                      color: activeTab === 'settings' ? colors.textInverse : colors.heroTextMuted,
                      fontSize: fontSize.xs,
                      fontWeight: '800',
                    }}
                  >
                    Settings
                  </Text>
                </Pressable>
              </View>

              <View style={styles.backBtnSpacer} />
            </View>

            {activeTab === 'profile' ? (
              <View style={styles.profileIdentityCenter}>
                <View
                  style={[
                    styles.avatarOuterRing,
                    {
                      borderColor: colors.heroAccent,
                      backgroundColor: colors.heroSurfaceStrong,
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text
                    style={{ color: colors.heroText, fontSize: fontSize.xxl, fontWeight: '900' }}
                  >
                    {initials}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.profileName,
                    { color: colors.heroText, fontSize: fontSize.xl, marginTop: spacing.md },
                  ]}
                >
                  {resolvedName}
                </Text>

                {user?.email ? (
                  <Text style={{ color: colors.heroTextMuted, fontSize: fontSize.sm, marginTop: 2 }}>
                    {user.email}
                  </Text>
                ) : null}

                <View
                  style={[
                    styles.identityPill,
                    {
                      backgroundColor: colors.heroSurface,
                      borderRadius: radius.pill,
                      marginTop: spacing.md,
                    },
                  ]}
                >
                  <Ionicons name="globe-outline" size={13} color={colors.heroAccent} />
                  <Text style={{ color: colors.heroText, fontSize: fontSize.xs, fontWeight: '700' }}>
                    {baseCurrency ?? 'USD'} · {timezone || 'UTC'}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ marginTop: spacing.xl }}>
                <Text style={{ color: colors.heroTextMuted, fontSize: fontSize.xs, fontWeight: '700' }}>
                  APP PREFERENCES
                </Text>
                <Text
                  style={[
                    styles.profileName,
                    { color: colors.heroText, fontSize: fontSize.xxl, marginTop: 2 },
                  ]}
                >
                  Settings
                </Text>
              </View>
            )}
          </View>

          {/* PROFILE VIEW */}
          {activeTab === 'profile' ? (
            <View style={{ paddingHorizontal: spacing.lg, gap: spacing.lg }}>
              {/* Overlapping Emerald Quick Status Strip */}
              <View
                style={[
                  styles.summaryStrip,
                  cardShadow(colors.shadowColor, isDark),
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radius.xl,
                    paddingVertical: spacing.md + 2,
                    paddingHorizontal: spacing.md,
                    marginTop: -36,
                  },
                ]}
              >
                <View style={styles.summaryCol}>
                  <Text style={{ color: colors.textMuted, fontSize: 10, fontWeight: '800' }}>
                    PAYDAY
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: colors.textPrimary,
                      fontSize: fontSize.sm,
                      fontWeight: '800',
                      marginTop: 3,
                    }}
                  >
                    {getCompactPaydayLabel(paydaySchedule)}
                  </Text>
                </View>

                <View style={[styles.summaryDivider, { backgroundColor: colors.divider }]} />

                <View style={styles.summaryCol}>
                  <Text style={{ color: colors.textMuted, fontSize: 10, fontWeight: '800' }}>
                    ALERTS
                  </Text>
                  <Text
                    style={{
                      color: isAlertsActive ? colors.primaryText : colors.status.warning.text,
                      fontSize: fontSize.sm,
                      fontWeight: '800',
                      marginTop: 3,
                    }}
                  >
                    {isAlertsActive ? 'Active' : 'Paused'}
                  </Text>
                </View>

                <View style={[styles.summaryDivider, { backgroundColor: colors.divider }]} />

                <View style={styles.summaryCol}>
                  <Text style={{ color: colors.textMuted, fontSize: 10, fontWeight: '800' }}>
                    REMINDERS
                  </Text>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: fontSize.sm,
                      fontWeight: '800',
                      marginTop: 3,
                    }}
                  >
                    {reminderOffsets.length} lead {reminderOffsets.length === 1 ? 'time' : 'times'}
                  </Text>
                </View>
              </View>

              <SectionHeading kicker="IDENTITY & PAYDAY" title="Your Account" />

              <Card padded={false} style={styles.menuCard}>
                <Pressable
                  onPress={() => setEditingProfile((prev) => !prev)}
                  style={({ pressed }) => [
                    styles.menuRow,
                    {
                      padding: spacing.lg,
                      borderBottomWidth: editingProfile ? StyleSheet.hairlineWidth : 0,
                      borderBottomColor: colors.divider,
                      backgroundColor: pressed ? colors.surfaceSubtle : 'transparent',
                    },
                  ]}
                >
                  <CategoryAvatar icon="person-circle-outline" tone="manualExpiry" size="md" />
                  <View style={styles.flex}>
                    <Text style={{ color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '700' }}>
                      Edit Profile & Payday
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}
                    >
                      {formatPaydaySchedule(paydaySchedule)}
                    </Text>
                  </View>
                  <Ionicons
                    name={editingProfile ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={colors.primary}
                  />
                </Pressable>

                {editingProfile ? (
                  <View
                    style={{
                      padding: spacing.lg,
                      gap: spacing.md,
                      backgroundColor: colors.surfaceSubtle,
                    }}
                  >
                    <TextField
                      label="Display name"
                      value={displayName}
                      onChangeText={setDisplayName}
                      placeholder="Optional"
                    />

                    <PickerSheet
                      label="Base currency"
                      selectedValue={baseCurrency}
                      options={currencyOptions}
                      onSelect={setBaseCurrency}
                      searchable
                    />

                    <TextField
                      label="Timezone (IANA)"
                      value={timezone}
                      onChangeText={setTimezone}
                      placeholder="Asia/Manila"
                      autoCapitalize="none"
                    />

                    <PaydayScheduleEditor value={paydaySchedule} onChange={setPaydaySchedule} />

                    {saveError ? (
                      <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>
                        {saveError}
                      </Text>
                    ) : null}

                    {saveMessage ? (
                      <Text style={{ color: colors.status.manualExpiry.text, fontSize: fontSize.xs }}>
                        {saveMessage}
                      </Text>
                    ) : null}

                    <Button
                      label="Save Profile"
                      icon="checkmark"
                      pill
                      loading={updateProfileMutation.isPending}
                      onPress={() => void handleSaveProfile()}
                    />
                  </View>
                ) : null}
              </Card>

              <Card onPress={() => navigation.navigate('PaymentSources')}>
                <View style={styles.menuRow}>
                  <CategoryAvatar icon="wallet-outline" tone="primaryOtp" size="md" />
                  <View style={styles.flex}>
                    <Text style={{ color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '700' }}>
                      Wallets & Payment Sources
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>
                      Manage cards, e-wallets & load labels
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </View>
              </Card>

              <Button
                label="Sign Out"
                icon="log-out-outline"
                variant="outline"
                pill
                loading={signingOut}
                onPress={handleSignOut}
              />
            </View>
          ) : (
            /* SETTINGS VIEW */
            <View style={{ padding: spacing.lg, gap: spacing.lg }}>
              {/* Appearance */}
              <Card style={{ gap: spacing.md }}>
                <View style={styles.inlineHeader}>
                  <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
                    Appearance
                  </Text>
                  <Badge tone="manualExpiry" label="Emerald Theme" />
                </View>
                <View
                  style={[
                    styles.themePillBar,
                    { backgroundColor: colors.surfaceSubtle, borderRadius: radius.pill, padding: 4 },
                  ]}
                >
                  {THEME_OPTIONS.map((option) => {
                    const active = preference === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => setPreference(option.value)}
                        style={[
                          styles.themeChip,
                          {
                            backgroundColor: active ? colors.primary : 'transparent',
                            borderRadius: radius.pill,
                            paddingVertical: spacing.sm + 2,
                          },
                        ]}
                      >
                        <Ionicons
                          name={option.icon}
                          size={15}
                          color={active ? colors.textInverse : colors.textSecondary}
                        />
                        <Text
                          style={{
                            color: active ? colors.textInverse : colors.textSecondary,
                            fontSize: fontSize.xs,
                            fontWeight: '700',
                          }}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </Card>

              {/* Default Reminder Lead Times */}
              <Card style={{ gap: spacing.md }}>
                <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
                  Default Reminder Lead Times
                </Text>
                <ReminderOffsetsPicker
                  selectedOffsets={reminderOffsets}
                  onChange={setReminderOffsets}
                  label="Alert me before deadlines"
                  helperText="Applies to every plan unless overridden individually."
                />
                {saveError ? (
                  <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>
                    {saveError}
                  </Text>
                ) : null}
                {saveMessage ? (
                  <Text style={{ color: colors.status.manualExpiry.text, fontSize: fontSize.xs }}>
                    {saveMessage}
                  </Text>
                ) : null}
                <Button
                  label="Save Reminder Defaults"
                  icon="checkmark"
                  pill
                  loading={updateProfileMutation.isPending}
                  onPress={() => void handleSaveProfile()}
                />
              </Card>

              {/* Push Notification Sync */}
              <Card style={{ gap: spacing.md }}>
                <View style={styles.menuRow}>
                  <CategoryAvatar
                    icon="notifications-outline"
                    tone={isAlertsActive ? 'manualExpiry' : 'warning'}
                    size="md"
                  />
                  <View style={styles.flex}>
                    <Text style={{ color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '700' }}>
                      Device Push Alerts
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>
                      {isAlertsActive
                        ? 'This device is registered for reminders'
                        : 'Requires a physical dev build to receive push alerts'}
                    </Text>
                  </View>
                  <Button
                    label="Sync"
                    variant="secondary"
                    compact
                    pill
                    loading={registeringPush}
                    onPress={() => void handleRetryPush()}
                  />
                </View>

                {pushMessage ? (
                  <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 17 }}>
                    {pushMessage}
                  </Text>
                ) : null}
              </Card>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  canopy: {
    overflow: 'hidden',
    position: 'relative',
  },
  canopyOrbTop: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    top: -85,
    right: -65,
  },
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnSpacer: {
    width: 38,
  },
  modePillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  modePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  profileIdentityCenter: {
    alignItems: 'center',
    marginTop: 20,
  },
  avatarOuterRing: {
    width: 74,
    height: 74,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileName: {
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  identityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 28,
  },
  menuCard: {
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  inlineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontWeight: '800',
  },
  themePillBar: {
    flexDirection: 'row',
  },
  themeChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
});
