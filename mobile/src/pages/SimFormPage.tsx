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
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MainStackParamList } from '../AppNavigator';
import { getReadableErrorMessage } from '../api/client';
import {
  useBootstrapQuery,
  useCreateSimCardMutation,
  useProfileQuery,
  useSimCardQuery,
  useUpdateSimCardMutation,
} from '../api/queries';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { PickerSheet } from '../components/PickerSheet';
import { ErrorState, LoadingState } from '../components/ScreenState';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import {
  createSimCardBodySchema,
  updateSimCardBodySchema,
} from '../types/api';
import {
  buildIsoWithOffset,
  extractLocalDateString,
  getTodayDateString,
} from '../utils/formatting';
import { type SimFormDraft, useAppStore } from '../utils/store';

type Props = NativeStackScreenProps<MainStackParamList, 'SimForm'>;

export function SimFormPage({ route, navigation }: Props) {
  const editingId = route.params?.id;
  const isEditing = Boolean(editingId);

  const { colors, spacing, fontSize, radius } = useTheme();
  const savedDraft = useAppStore((state) => state.simDraft);
  const saveDraft = useAppStore((state) => state.saveSimDraft);
  const clearDraft = useAppStore((state) => state.clearSimDraft);

  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();
  const existingQuery = useSimCardQuery(editingId ?? '', isEditing);

  const createMutation = useCreateSimCardMutation();
  const updateMutation = useUpdateSimCardMutation();

  const [hydrated, setHydrated] = useState(false);
  const [restoredDraftNotice, setRestoredDraftNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [label, setLabel] = useState('');
  const [maskedNumber, setMaskedNumber] = useState('');
  const [carrierRuleId, setCarrierRuleId] = useState('');
  const [currencyCode, setCurrencyCode] = useState('');
  const [balanceText, setBalanceText] = useState('');
  const [lastLoadDate, setLastLoadDate] = useState(getTodayDateString());
  const [lastActivityDate, setLastActivityDate] = useState(getTodayDateString());
  const [notes, setNotes] = useState('');
  const [isPrimaryOtp, setIsPrimaryOtp] = useState(false);

  const applyDraft = (draft: SimFormDraft) => {
    setLabel(draft.label);
    setMaskedNumber(draft.masked_number);
    setCarrierRuleId(draft.carrier_rule_id);
    setCurrencyCode(draft.currency_code);
    setBalanceText(draft.regular_load_balance_text);
    setLastLoadDate(draft.last_regular_load_date);
    setLastActivityDate(draft.last_paid_activity_date);
    setNotes(draft.notes);
    setIsPrimaryOtp(draft.is_primary_otp);
  };

  useEffect(() => {
    navigation.setOptions({
      title: isEditing ? 'Edit SIM Card' : 'Add SIM Card',
    });
  }, [navigation, isEditing]);

  useEffect(() => {
    if (hydrated || !bootstrapQuery.data) {
      return;
    }

    if (isEditing) {
      const existing = existingQuery.data;
      if (!existing) {
        return;
      }
      if (savedDraft && savedDraft.editingId === editingId) {
        applyDraft(savedDraft);
        setRestoredDraftNotice(true);
      } else {
        setLabel(existing.label);
        setMaskedNumber(existing.masked_number);
        setCarrierRuleId(existing.carrier_rule_id);
        setCurrencyCode(existing.currency_code);
        setBalanceText(
          existing.regular_load_balance !== null ? String(existing.regular_load_balance) : '',
        );
        setLastLoadDate(extractLocalDateString(existing.last_regular_load_at));
        setLastActivityDate(extractLocalDateString(existing.last_paid_activity_at));
        setNotes(existing.notes ?? '');
        setIsPrimaryOtp(existing.is_primary_otp);
      }
      setHydrated(true);
      return;
    }

    if (savedDraft && !savedDraft.editingId) {
      applyDraft(savedDraft);
      setRestoredDraftNotice(true);
    } else {
      setCarrierRuleId(bootstrapQuery.data.carrier_rules[0]?.id ?? '');
      setCurrencyCode(
        profileQuery.data?.base_currency_code ?? bootstrapQuery.data.currencies[0]?.code ?? '',
      );
    }
    setHydrated(true);
  }, [hydrated, isEditing, editingId, bootstrapQuery.data, existingQuery.data, profileQuery.data, savedDraft]);

  const carrierOptions = useMemo(
    () =>
      (bootstrapQuery.data?.carrier_rules ?? []).map((rule) => ({
        value: rule.id,
        label: rule.display_name,
        subtitle: `Load: ${rule.regular_load_validity_days}d · Inactivity cutoff: ${rule.sim_inactivity_days}d`,
      })),
    [bootstrapQuery.data?.carrier_rules],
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

  const handleSubmit = async () => {
    setFormError(null);

    let parsedBalance: number | null = null;
    if (balanceText.trim().length > 0) {
      const value = Number.parseFloat(balanceText.trim());
      if (!Number.isFinite(value) || value < 0) {
        setFormError('Regular load balance must be a valid non-negative number.');
        return;
      }
      parsedBalance = value;
    }

    let lastLoadIso: string | null = null;
    if (lastLoadDate.trim().length > 0) {
      lastLoadIso = buildIsoWithOffset(lastLoadDate, '09:00');
      if (!lastLoadIso) {
        setFormError('Last regular load date must use YYYY-MM-DD format.');
        return;
      }
    }

    let lastActivityIso: string | null = null;
    if (lastActivityDate.trim().length > 0) {
      lastActivityIso = buildIsoWithOffset(lastActivityDate, '09:00');
      if (!lastActivityIso) {
        setFormError('Last paid activity date must use YYYY-MM-DD format.');
        return;
      }
    }

    const payload = {
      label: label.trim(),
      masked_number: maskedNumber.trim(),
      carrier_rule_id: carrierRuleId,
      currency_code: currencyCode,
      regular_load_balance: parsedBalance,
      last_regular_load_at: lastLoadIso,
      last_paid_activity_at: lastActivityIso,
      notes: notes.trim().length > 0 ? notes.trim() : null,
      is_primary_otp: isPrimaryOtp,
    };

    const schema = isEditing ? updateSimCardBodySchema : createSimCardBodySchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check the SIM details.');
      return;
    }

    saveDraft({
      editingId,
      label,
      masked_number: maskedNumber,
      carrier_rule_id: carrierRuleId,
      currency_code: currencyCode,
      regular_load_balance_text: balanceText,
      last_regular_load_date: lastLoadDate,
      last_paid_activity_date: lastActivityDate,
      notes,
      is_primary_otp: isPrimaryOtp,
    });

    try {
      if (isEditing && editingId) {
        await updateMutation.mutateAsync({ id: editingId, body: parsed.data });
      } else {
        await createMutation.mutateAsync(createSimCardBodySchema.parse(payload));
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
        <LoadingState message="Loading carrier rules..." />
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
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl }}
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
                Restored your unsaved SIM draft.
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

          <Card style={{ gap: spacing.md }}>
            <TextField
              label="SIM label"
              value={label}
              onChangeText={setLabel}
              placeholder="e.g. Primary Globe SIM or Pocket Wi-Fi"
            />

            <TextField
              label="Masked phone number"
              value={maskedNumber}
              onChangeText={setMaskedNumber}
              placeholder="e.g. ****1234 or +63 *** *** 1234"
              helperText="Privacy rule: store only a masked number (full 7+ digit numbers are blocked)."
            />

            <PickerSheet
              label="Carrier rule preset"
              placeholder="Select telecom carrier"
              selectedValue={carrierRuleId || null}
              options={carrierOptions}
              onSelect={(val) => setCarrierRuleId(val ?? '')}
              searchable
              helperText="Validity and inactivity cutoff estimates are calculated from carrier config."
            />

            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
                  Primary OTP number
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: fontSize.xs }}>
                  Shows a high-visibility shield badge on your timeline so you never lose bank/account OTP access.
                </Text>
              </View>
              <Switch
                value={isPrimaryOtp}
                onValueChange={setIsPrimaryOtp}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
              />
            </View>
          </Card>

          <Card style={{ gap: spacing.md }}>
            <View style={[styles.twoCol, { gap: spacing.md }]}>
              <TextField
                label="Regular load balance"
                value={balanceText}
                onChangeText={setBalanceText}
                placeholder="Optional"
                keyboardType="decimal-pad"
                containerStyle={styles.col}
              />
              <View style={styles.col}>
                <PickerSheet
                  label="Currency"
                  selectedValue={currencyCode || null}
                  options={currencyOptions}
                  onSelect={(val) => setCurrencyCode(val ?? '')}
                />
              </View>
            </View>

            <TextField
              label="Last regular load date (optional)"
              value={lastLoadDate}
              onChangeText={setLastLoadDate}
              placeholder="YYYY-MM-DD"
              helperText="Used to compute your regular prepaid load expiry clock."
            />

            <TextField
              label="Last paid activity date (optional)"
              value={lastActivityDate}
              onChangeText={setLastActivityDate}
              placeholder="YYYY-MM-DD"
              helperText="Used to compute your SIM inactivity deactivation cutoff."
            />

            <TextField
              label="Notes (optional)"
              value={notes}
              onChangeText={setNotes}
              placeholder="Device slot, bank accounts linked, or top-up reminder..."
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
            label={isEditing ? 'Save SIM Changes' : 'Save SIM Card'}
            icon="checkmark"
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
  twoCol: {
    flexDirection: 'row',
  },
  col: {
    flex: 1,
  },
  errorBanner: {
    borderWidth: 1,
  },
});
