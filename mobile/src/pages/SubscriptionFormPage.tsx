import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MainStackParamList } from '../AppNavigator';
import { getReadableErrorMessage } from '../api/client';
import {
  useBootstrapQuery,
  useCreateSubscriptionMutation,
  usePaymentSourcesQuery,
  useProfileQuery,
  useSimCardsQuery,
  useSubscriptionQuery,
  useUpdateSubscriptionMutation,
} from '../api/queries';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { PickerSheet } from '../components/PickerSheet';
import { ReminderOffsetsPicker } from '../components/ReminderOffsetsPicker';
import { ErrorState, LoadingState } from '../components/ScreenState';
import { ReceiptTearDivider } from '../components/SectionDivider';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import {
  createSubscriptionBodySchema,
  type CycleUnit,
  type DeadlineMode,
  type SubscriptionStatus,
  updateSubscriptionBodySchema,
} from '../types/api';
import {
  buildCurrencyMap,
  buildIsoWithOffset,
  extractLocalDateString,
  extractLocalTimeString,
  getTodayDateString,
} from '../utils/formatting';
import { type SubscriptionFormDraft, useAppStore } from '../utils/store';

type Props = NativeStackScreenProps<MainStackParamList, 'SubscriptionForm'>;

const STATUS_OPTIONS: ReadonlyArray<{ value: SubscriptionStatus; label: string }> = [
  { value: 'active', label: 'Active' },
  { value: 'trial', label: 'Free Trial' },
  { value: 'paused', label: 'Paused' },
  { value: 'canceled', label: 'Canceled' },
  { value: 'expired', label: 'Expired' },
];

const CUSTOM_UNIT_OPTIONS: ReadonlyArray<{ value: CycleUnit; label: string }> = [
  { value: 'hour', label: 'Hours' },
  { value: 'day', label: 'Days' },
  { value: 'week', label: 'Weeks' },
  { value: 'month', label: 'Months' },
  { value: 'year', label: 'Years' },
];

export function SubscriptionFormPage({ route, navigation }: Props) {
  const editingId = route.params?.id;
  const prefillSimCardId = route.params?.prefillSimCardId ?? null;
  const prefillDeadlineMode = route.params?.prefillDeadlineMode;
  const isEditing = Boolean(editingId);

  const { colors, spacing, fontSize, radius } = useTheme();
  const savedDraft = useAppStore((state) => state.subscriptionDraft);
  const saveDraft = useAppStore((state) => state.saveSubscriptionDraft);
  const clearDraft = useAppStore((state) => state.clearSubscriptionDraft);

  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();
  const paymentSourcesQuery = usePaymentSourcesQuery();
  const simCardsQuery = useSimCardsQuery();
  const existingQuery = useSubscriptionQuery(editingId ?? '', isEditing);

  const createMutation = useCreateSubscriptionMutation();
  const updateMutation = useUpdateSubscriptionMutation();

  const [hydrated, setHydrated] = useState(false);
  const [restoredDraftNotice, setRestoredDraftNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [deadlineMode, setDeadlineMode] = useState<DeadlineMode>(
    prefillDeadlineMode ?? 'auto_renew',
  );
  const [status, setStatus] = useState<SubscriptionStatus>('active');
  const [serviceDirectoryId, setServiceDirectoryId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState('');
  const [paymentSourceId, setPaymentSourceId] = useState<string | null>(null);
  const [simCardId, setSimCardId] = useState<string | null>(prefillSimCardId);
  const [amountText, setAmountText] = useState('');
  const [currencyCode, setCurrencyCode] = useState('');
  const [cycleMode, setCycleMode] = useState<'preset' | 'custom'>('preset');
  const [billingCycleCode, setBillingCycleCode] = useState<string | null>(null);
  const [customUnit, setCustomUnit] = useState<CycleUnit>('day');
  const [customIntervalText, setCustomIntervalText] = useState('30');
  const [nextDueDate, setNextDueDate] = useState(getTodayDateString());
  const [nextDueTime, setNextDueTime] = useState('09:00');
  const [trialEndsDate, setTrialEndsDate] = useState(getTodayDateString());
  const [trialEndsTime, setTrialEndsTime] = useState('09:00');
  const [rolloverCapable, setRolloverCapable] = useState(false);
  const [dataAllowanceGbText, setDataAllowanceGbText] = useState('');
  const [notes, setNotes] = useState('');
  const [useCustomReminders, setUseCustomReminders] = useState(false);
  const [customReminderOffsets, setCustomReminderOffsets] = useState<number[]>([4320, 1440]);

  const currencyMap = useMemo(
    () => buildCurrencyMap(bootstrapQuery.data?.currencies),
    [bootstrapQuery.data?.currencies],
  );
  const activeCurrencySymbol = currencyMap.get(currencyCode.toUpperCase())?.symbol ?? currencyCode;

  const applyDraft = (draft: SubscriptionFormDraft) => {
    setTitle(draft.title);
    setDeadlineMode(draft.deadline_mode);
    setStatus(draft.status);
    setServiceDirectoryId(draft.service_directory_id);
    setCategoryId(draft.category_id);
    setPaymentSourceId(draft.payment_source_id);
    setSimCardId(draft.sim_card_id);
    setAmountText(draft.amountText);
    setCurrencyCode(draft.currency_code);
    setCycleMode(draft.cycleMode);
    setBillingCycleCode(draft.billing_cycle_code);
    setCustomUnit(draft.custom_unit);
    setCustomIntervalText(draft.custom_interval_text);
    setNextDueDate(draft.next_due_date);
    setNextDueTime(draft.next_due_time);
    setTrialEndsDate(draft.trial_ends_date);
    setTrialEndsTime(draft.trial_ends_time);
    setRolloverCapable(draft.rollover_capable);
    setDataAllowanceGbText(draft.data_allowance_gb_text);
    setNotes(draft.notes);
    setUseCustomReminders(draft.use_custom_reminders);
    setCustomReminderOffsets(draft.custom_reminder_offsets_min);
  };

  useEffect(() => {
    navigation.setOptions({
      title: isEditing ? 'Edit Plan' : 'New Plan / Promo',
    });
  }, [navigation, isEditing]);

  useEffect(() => {
    if (hydrated || !bootstrapQuery.data) {
      return;
    }

    const bootstrap = bootstrapQuery.data;
    if (isEditing) {
      const existing = existingQuery.data;
      if (!existing) {
        return;
      }
      if (savedDraft && savedDraft.editingId === editingId) {
        applyDraft(savedDraft);
        setRestoredDraftNotice(true);
      } else {
        setTitle(existing.title);
        setDeadlineMode(existing.deadline_mode);
        setStatus(existing.status);
        setServiceDirectoryId(existing.service_directory_id);
        setCategoryId(existing.category_id);
        setPaymentSourceId(existing.payment_source_id);
        setSimCardId(existing.sim_card_id);
        setAmountText(String(existing.amount));
        setCurrencyCode(existing.currency_code);
        if (existing.billing_cycle_code) {
          setCycleMode('preset');
          setBillingCycleCode(existing.billing_cycle_code);
        } else {
          setCycleMode('custom');
          setCustomUnit(existing.custom_unit ?? 'day');
          setCustomIntervalText(String(existing.custom_interval ?? 30));
        }
        setNextDueDate(extractLocalDateString(existing.next_due_at) || getTodayDateString());
        setNextDueTime(extractLocalTimeString(existing.next_due_at));
        setTrialEndsDate(extractLocalDateString(existing.trial_ends_at) || getTodayDateString());
        setTrialEndsTime(extractLocalTimeString(existing.trial_ends_at));
        setRolloverCapable(existing.rollover_capable);
        setDataAllowanceGbText(
          existing.data_allowance_gb !== null ? String(existing.data_allowance_gb) : '',
        );
        setNotes(existing.notes ?? '');
        setUseCustomReminders(existing.custom_reminder_offsets_min !== null);
        setCustomReminderOffsets(
          existing.custom_reminder_offsets_min ??
            profileQuery.data?.default_reminder_offsets_min ?? [4320, 1440],
        );
      }
      setHydrated(true);
      return;
    }

    if (savedDraft && !savedDraft.editingId && !prefillSimCardId && !prefillDeadlineMode) {
      applyDraft(savedDraft);
      setRestoredDraftNotice(true);
    } else {
      setCategoryId(bootstrap.categories[0]?.id ?? '');
      setCurrencyCode(
        profileQuery.data?.base_currency_code ?? bootstrap.currencies[0]?.code ?? '',
      );
      setBillingCycleCode(bootstrap.billing_cycles[0]?.code ?? null);
      if (profileQuery.data?.default_reminder_offsets_min.length) {
        setCustomReminderOffsets(profileQuery.data.default_reminder_offsets_min);
      }
    }
    setHydrated(true);
  }, [
    hydrated,
    isEditing,
    editingId,
    bootstrapQuery.data,
    existingQuery.data,
    profileQuery.data,
    savedDraft,
    prefillSimCardId,
    prefillDeadlineMode,
  ]);

  const serviceList = bootstrapQuery.data?.service_directory ?? [];

  const categoryOptions = useMemo(
    () =>
      (bootstrapQuery.data?.categories ?? []).map((cat) => ({
        value: cat.id,
        label: cat.label,
      })),
    [bootstrapQuery.data?.categories],
  );

  const currencyOptions = useMemo(
    () =>
      (bootstrapQuery.data?.currencies ?? []).map((currency) => ({
        value: currency.code,
        label: `${currency.code} (${currency.symbol})`,
        subtitle: currency.name,
      })),
    [bootstrapQuery.data?.currencies],
  );

  const cycleOptions = useMemo(
    () =>
      (bootstrapQuery.data?.billing_cycles ?? []).map((cycle) => ({
        value: cycle.code,
        label: cycle.label,
      })),
    [bootstrapQuery.data?.billing_cycles],
  );

  const paymentSourceOptions = useMemo(
    () =>
      (paymentSourcesQuery.data ?? []).map((src) => ({
        value: src.id,
        label: src.label,
        subtitle: `${src.source_type.replace(/_/g, ' ')} · ${src.currency_code}${
          src.last_four ? ` · ••••${src.last_four}` : ''
        }`,
      })),
    [paymentSourcesQuery.data],
  );

  const simOptions = useMemo(
    () =>
      (simCardsQuery.data ?? []).map((sim) => ({
        value: sim.id,
        label: sim.label,
        subtitle: `${sim.carrier_rule.display_name} · ${sim.masked_number}`,
      })),
    [simCardsQuery.data],
  );

  const handleSelectService = (selectedId: string | null) => {
    setServiceDirectoryId(selectedId);
    if (!selectedId) {
      return;
    }
    const match = serviceList.find((item) => item.id === selectedId);
    if (match) {
      setTitle(match.name);
      if (match.default_category_id) {
        setCategoryId(match.default_category_id);
      }
    }
  };

  const handleSubmit = async () => {
    setFormError(null);

    const parsedAmount = Number.parseFloat(amountText.trim());
    if (!Number.isFinite(parsedAmount)) {
      setFormError('Enter a valid amount (0 or higher).');
      return;
    }

    const nextDueIso = buildIsoWithOffset(nextDueDate, nextDueTime);
    if (!nextDueIso) {
      setFormError('Enter a valid next due date (YYYY-MM-DD) and time (HH:mm).');
      return;
    }

    let trialEndsIso: string | null = null;
    if (status === 'trial') {
      trialEndsIso = buildIsoWithOffset(trialEndsDate, trialEndsTime);
      if (!trialEndsIso) {
        setFormError('Enter a valid trial end date (YYYY-MM-DD) and time (HH:mm).');
        return;
      }
    }

    let parsedDataAllowance: number | null = null;
    if (dataAllowanceGbText.trim().length > 0) {
      const gb = Number.parseFloat(dataAllowanceGbText.trim());
      if (!Number.isFinite(gb) || gb < 0) {
        setFormError('Data allowance (GB) must be a valid non-negative number.');
        return;
      }
      parsedDataAllowance = gb;
    }

    const parsedCustomInterval = Number.parseInt(customIntervalText.trim(), 10);

    const payload = {
      title: title.trim(),
      deadline_mode: deadlineMode,
      status,
      service_directory_id: serviceDirectoryId,
      category_id: categoryId,
      payment_source_id: paymentSourceId,
      sim_card_id: simCardId,
      amount: parsedAmount,
      currency_code: currencyCode,
      billing_cycle_code: cycleMode === 'preset' ? billingCycleCode : null,
      custom_unit: cycleMode === 'custom' ? customUnit : null,
      custom_interval:
        cycleMode === 'custom' && Number.isFinite(parsedCustomInterval)
          ? parsedCustomInterval
          : null,
      next_due_at: nextDueIso,
      trial_ends_at: trialEndsIso,
      rollover_capable: rolloverCapable,
      data_allowance_gb: parsedDataAllowance,
      notes: notes.trim().length > 0 ? notes.trim() : null,
      custom_reminder_offsets_min: useCustomReminders ? customReminderOffsets : null,
    };

    const schema = isEditing ? updateSubscriptionBodySchema : createSubscriptionBodySchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check the highlighted fields.');
      return;
    }

    saveDraft({
      editingId,
      title,
      deadline_mode: deadlineMode,
      status,
      service_directory_id: serviceDirectoryId,
      category_id: categoryId,
      payment_source_id: paymentSourceId,
      sim_card_id: simCardId,
      amountText,
      currency_code: currencyCode,
      cycleMode,
      billing_cycle_code: billingCycleCode,
      custom_unit: customUnit,
      custom_interval_text: customIntervalText,
      next_due_date: nextDueDate,
      next_due_time: nextDueTime,
      trial_ends_date: trialEndsDate,
      trial_ends_time: trialEndsTime,
      rollover_capable: rolloverCapable,
      data_allowance_gb_text: dataAllowanceGbText,
      notes,
      use_custom_reminders: useCustomReminders,
      custom_reminder_offsets_min: customReminderOffsets,
    });

    try {
      if (isEditing && editingId) {
        await updateMutation.mutateAsync({ id: editingId, body: parsed.data });
      } else {
        await createMutation.mutateAsync(createSubscriptionBodySchema.parse(payload));
      }
      clearDraft();
      navigation.goBack();
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    }
  };

  if (bootstrapQuery.isLoading || (isEditing && existingQuery.isLoading)) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading form options..." />
      </SafeAreaView>
    );
  }

  if (bootstrapQuery.isError || (isEditing && existingQuery.isError)) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          message={getReadableErrorMessage(bootstrapQuery.error ?? existingQuery.error)}
          onRetry={() => {
            void bootstrapQuery.refetch();
            if (isEditing) void existingQuery.refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={{
            padding: spacing.lg,
            gap: spacing.lg,
            paddingBottom: spacing.xxxl,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {restoredDraftNotice ? (
            <View
              style={[
                styles.draftBanner,
                {
                  backgroundColor: colors.status.warning.background,
                  borderColor: colors.status.warning.border,
                  borderRadius: radius.md,
                  padding: spacing.md,
                },
              ]}
            >
              <Text style={{ color: colors.status.warning.text, fontSize: fontSize.xs, flex: 1 }}>
                Restored your unsaved draft after an earlier interruption.
              </Text>
              <Pressable
                onPress={() => {
                  clearDraft();
                  setRestoredDraftNotice(false);
                }}
              >
                <Text
                  style={{
                    color: colors.status.warning.text,
                    fontSize: fontSize.xs,
                    fontWeight: '700',
                    textDecorationLine: 'underline',
                  }}
                >
                  Dismiss
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Receipt-Pad Studio: Sculpted Top Amount Basin + Perforated Tear Seam */}
          <Card padded={false} style={styles.receiptPad}>
            <View
              style={{
                backgroundColor: colors.heroBackground,
                padding: spacing.lg,
                gap: spacing.md,
              }}
            >
              <View
                style={[
                  styles.modePillBar,
                  { backgroundColor: colors.heroSurface, borderRadius: radius.pill, padding: 4 },
                ]}
              >
                <Pressable
                  onPress={() => setDeadlineMode('auto_renew')}
                  style={[
                    styles.modePill,
                    {
                      backgroundColor:
                        deadlineMode === 'auto_renew' ? colors.surface : 'transparent',
                      borderRadius: radius.pill,
                      paddingVertical: spacing.sm,
                    },
                  ]}
                >
                  <Ionicons
                    name="repeat-outline"
                    size={14}
                    color={
                      deadlineMode === 'auto_renew'
                        ? colors.status.autoRenew.icon
                        : colors.heroTextMuted
                    }
                  />
                  <Text
                    style={{
                      color:
                        deadlineMode === 'auto_renew'
                          ? colors.status.autoRenew.text
                          : colors.heroTextMuted,
                      fontWeight: '800',
                      fontSize: fontSize.xs,
                    }}
                  >
                    Stop-Charge
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setDeadlineMode('manual_expiry')}
                  style={[
                    styles.modePill,
                    {
                      backgroundColor:
                        deadlineMode === 'manual_expiry' ? colors.surface : 'transparent',
                      borderRadius: radius.pill,
                      paddingVertical: spacing.sm,
                    },
                  ]}
                >
                  <Ionicons
                    name="flash-outline"
                    size={14}
                    color={
                      deadlineMode === 'manual_expiry'
                        ? colors.status.manualExpiry.icon
                        : colors.heroTextMuted
                    }
                  />
                  <Text
                    style={{
                      color:
                        deadlineMode === 'manual_expiry'
                          ? colors.status.manualExpiry.text
                          : colors.heroTextMuted,
                      fontWeight: '800',
                      fontSize: fontSize.xs,
                    }}
                  >
                    Keep-Alive
                  </Text>
                </Pressable>
              </View>

              <View style={styles.heroAmountWrap}>
                <Text
                  style={{
                    color: colors.heroTextMuted,
                    fontSize: 10,
                    fontWeight: '800',
                    letterSpacing: 1,
                  }}
                >
                  {deadlineMode === 'auto_renew'
                    ? 'AUTO-RENEW AMOUNT'
                    : 'PREPAID PROMO / TOP-UP'}
                </Text>
                <View style={styles.heroAmountInputRow}>
                  <Text
                    style={[
                      styles.heroCurrencySymbol,
                      { color: colors.heroAccent, fontSize: fontSize.xxl },
                    ]}
                  >
                    {activeCurrencySymbol || '•'}
                  </Text>
                  <TextInput
                    value={amountText}
                    onChangeText={setAmountText}
                    placeholder="0.00"
                    placeholderTextColor={colors.heroTextMuted}
                    keyboardType="decimal-pad"
                    style={[
                      styles.heroAmountInput,
                      { color: colors.heroText, fontSize: fontSize.hero },
                    ]}
                  />
                </View>
              </View>
            </View>

            <ReceiptTearDivider />

            <View style={{ padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md }}>
              <PickerSheet
                label="Currency"
                selectedValue={currencyCode || null}
                options={currencyOptions}
                onSelect={(val) => setCurrencyCode(val ?? '')}
                searchable
              />

              {serviceList.length > 0 ? (
                <View style={{ gap: spacing.sm }}>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                    QUICK PICK PROVIDER
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: spacing.sm }}
                  >
                    {serviceList.map((svc) => {
                      const selected = serviceDirectoryId === svc.id;
                      return (
                        <Pressable
                          key={svc.id}
                          onPress={() => handleSelectService(selected ? null : svc.id)}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: selected
                                ? colors.primarySoft
                                : colors.surfaceSubtle,
                              borderColor: selected ? colors.primary : colors.border,
                              borderRadius: radius.pill,
                              paddingHorizontal: spacing.md,
                              paddingVertical: spacing.sm,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              color: selected ? colors.primaryText : colors.textPrimary,
                              fontSize: fontSize.xs,
                              fontWeight: '700',
                            }}
                          >
                            {svc.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              <TextField
                label="Plan or promo name"
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Spotify Duo or Go+99 7-Day Promo"
              />
            </View>
          </Card>

          <Card style={{ gap: spacing.md }}>
            <View style={{ gap: spacing.xs + 2 }}>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
                Status
              </Text>
              <View style={styles.chipRow}>
                {STATUS_OPTIONS.map((opt) => {
                  const active = status === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setStatus(opt.value)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primarySoft : colors.surfaceSubtle,
                          borderColor: active ? colors.primary : colors.border,
                          borderRadius: radius.pill,
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.sm,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.primaryText : colors.textSecondary,
                          fontSize: fontSize.xs,
                          fontWeight: '700',
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={{ gap: spacing.sm }}>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
                Billing / validity cycle
              </Text>
              <View style={[styles.segmentRow, { gap: spacing.sm }]}>
                {(['preset', 'custom'] as const).map((mode) => {
                  const active = cycleMode === mode;
                  return (
                    <Pressable
                      key={mode}
                      onPress={() => setCycleMode(mode)}
                      style={[
                        styles.chip,
                        {
                          flex: 1,
                          alignItems: 'center',
                          backgroundColor: active ? colors.primarySoft : colors.surfaceSubtle,
                          borderColor: active ? colors.primary : colors.border,
                          borderRadius: radius.md,
                          paddingVertical: spacing.sm + 2,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? colors.primaryText : colors.textSecondary,
                          fontSize: fontSize.xs,
                          fontWeight: '700',
                        }}
                      >
                        {mode === 'preset' ? 'Preset Cycle' : 'Custom Interval'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {cycleMode === 'preset' ? (
              <PickerSheet
                label="Preset cycle"
                placeholder="Select cycle"
                selectedValue={billingCycleCode}
                options={cycleOptions}
                onSelect={setBillingCycleCode}
              />
            ) : (
              <View style={[styles.twoCol, { gap: spacing.md }]}>
                <TextField
                  label="Every N"
                  value={customIntervalText}
                  onChangeText={setCustomIntervalText}
                  keyboardType="number-pad"
                  placeholder="30"
                  containerStyle={styles.col}
                />
                <View style={styles.col}>
                  <PickerSheet
                    label="Unit"
                    selectedValue={customUnit}
                    options={CUSTOM_UNIT_OPTIONS.map((item) => ({
                      value: item.value,
                      label: item.label,
                    }))}
                    onSelect={(val) => {
                      if (val) setCustomUnit(val as CycleUnit);
                    }}
                  />
                </View>
              </View>
            )}

            <View style={[styles.twoCol, { gap: spacing.md }]}>
              <TextField
                label="Next due date"
                value={nextDueDate}
                onChangeText={setNextDueDate}
                placeholder="YYYY-MM-DD"
                containerStyle={styles.col}
              />
              <TextField
                label="Time (24h)"
                value={nextDueTime}
                onChangeText={setNextDueTime}
                placeholder="09:00"
                containerStyle={styles.col}
              />
            </View>

            {status === 'trial' ? (
              <View style={[styles.twoCol, { gap: spacing.md }]}>
                <TextField
                  label="Trial ends date"
                  value={trialEndsDate}
                  onChangeText={setTrialEndsDate}
                  placeholder="YYYY-MM-DD"
                  containerStyle={styles.col}
                />
                <TextField
                  label="Trial end time"
                  value={trialEndsTime}
                  onChangeText={setTrialEndsTime}
                  placeholder="09:00"
                  containerStyle={styles.col}
                />
              </View>
            ) : null}
          </Card>

          <Card style={{ gap: spacing.md }}>
            <PickerSheet
              label="Category"
              placeholder="Select category"
              selectedValue={categoryId || null}
              options={categoryOptions}
              onSelect={(val) => setCategoryId(val ?? '')}
              searchable
            />

            <PickerSheet
              label="Wallet / payment source (optional)"
              placeholder="None selected"
              selectedValue={paymentSourceId}
              options={paymentSourceOptions}
              onSelect={setPaymentSourceId}
              allowClear
              clearLabel="No linked payment source"
            />

            <PickerSheet
              label="Linked SIM card (optional)"
              placeholder="None selected"
              selectedValue={simCardId}
              options={simOptions}
              onSelect={setSimCardId}
              allowClear
              clearLabel="No linked SIM card"
            />

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
                  Rollover data capable
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: fontSize.xs }}>
                  Highlight when renewing early preserves unused prepaid data.
                </Text>
              </View>
              <Switch
                value={rolloverCapable}
                onValueChange={setRolloverCapable}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
              />
            </View>

            <TextField
              label="Data allowance (GB, optional)"
              value={dataAllowanceGbText}
              onChangeText={setDataAllowanceGbText}
              placeholder="e.g. 8"
              keyboardType="decimal-pad"
            />

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
                  Custom reminder offsets
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: fontSize.xs }}>
                  Override your profile default reminders for this plan.
                </Text>
              </View>
              <Switch
                value={useCustomReminders}
                onValueChange={setUseCustomReminders}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
              />
            </View>

            {useCustomReminders ? (
              <ReminderOffsetsPicker
                selectedOffsets={customReminderOffsets}
                onChange={setCustomReminderOffsets}
              />
            ) : null}

            <TextField
              label="Notes (optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Promo code, cancellation steps, or family plan note..."
              multiline
            />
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
            label={isEditing ? 'Save Changes' : 'Save Plan'}
            icon="checkmark"
            pill
            loading={isSaving}
            onPress={() => void handleSubmit()}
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
  draftBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
  },
  receiptPad: {
    overflow: 'hidden',
  },
  modePillBar: {
    flexDirection: 'row',
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroAmountWrap: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  heroAmountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroCurrencySymbol: {
    fontWeight: '800',
  },
  heroAmountInput: {
    fontWeight: '800',
    minWidth: 130,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  segmentRow: {
    flexDirection: 'row',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    borderWidth: 1,
  },
  twoCol: {
    flexDirection: 'row',
  },
  col: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchText: {
    flex: 1,
    gap: 2,
  },
  errorBanner: {
    borderWidth: 1,
  },
});
