import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { MainStackParamList } from '../AppNavigator';
import { getReadableErrorMessage } from '../api/client';
import {
  useBootstrapQuery,
  useCancelSubscriptionMutation,
  useDeleteSubscriptionMutation,
  useMarkSubscriptionPaidMutation,
  usePaymentSourcesQuery,
  useProfileQuery,
  useSimCardsQuery,
  useSubscriptionQuery,
  useUpdateSubscriptionMutation,
} from '../api/queries';
import { Badge, type BadgeTone } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { ErrorState, LoadingState } from '../components/ScreenState';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import {
  buildCurrencyMap,
  computeDaysUntil,
  formatCountdownLabel,
  formatCycleSummary,
  formatMoney,
  formatReminderOffset,
  formatShortDateTime,
  resolveCategoryIconName,
} from '../utils/formatting';
import { openSafeExternalUrl } from '../utils/safeLinking';

type Props = NativeStackScreenProps<MainStackParamList, 'SubscriptionDetail'>;

export function SubscriptionDetailPage({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors, spacing, fontSize, radius } = useTheme();

  const subscriptionQuery = useSubscriptionQuery(id);
  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();
  const paymentSourcesQuery = usePaymentSourcesQuery();
  const simCardsQuery = useSimCardsQuery();

  const markPaidMutation = useMarkSubscriptionPaidMutation();
  const updateMutation = useUpdateSubscriptionMutation();
  const cancelMutation = useCancelSubscriptionMutation();
  const deleteMutation = useDeleteSubscriptionMutation();

  const [markPaidModalOpen, setMarkPaidModalOpen] = useState(false);
  const [overrideAmountText, setOverrideAmountText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const currencyMap = useMemo(
    () => buildCurrencyMap(bootstrapQuery.data?.currencies),
    [bootstrapQuery.data?.currencies],
  );

  if (subscriptionQuery.isLoading && !subscriptionQuery.data) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading plan details..." />
      </SafeAreaView>
    );
  }

  if (subscriptionQuery.isError || !subscriptionQuery.data) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load plan"
          message={getReadableErrorMessage(subscriptionQuery.error)}
          onRetry={() => void subscriptionQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const sub = subscriptionQuery.data;
  const timezone = profileQuery.data?.timezone;
  const category = bootstrapQuery.data?.categories.find((cat) => cat.id === sub.category_id);
  const serviceItem = sub.service_directory_id
    ? bootstrapQuery.data?.service_directory.find((svc) => svc.id === sub.service_directory_id)
    : undefined;
  const paymentSource = sub.payment_source_id
    ? paymentSourcesQuery.data?.find((src) => src.id === sub.payment_source_id)
    : undefined;
  const linkedSim = sub.sim_card_id
    ? simCardsQuery.data?.find((sim) => sim.id === sub.sim_card_id)
    : undefined;

  const dueIso = sub.status === 'trial' && sub.trial_ends_at ? sub.trial_ends_at : sub.next_due_at;
  const daysLeft = computeDaysUntil(dueIso);
  const cycleLabel = formatCycleSummary(
    sub.billing_cycle_code,
    sub.custom_unit,
    sub.custom_interval,
    bootstrapQuery.data?.billing_cycles,
  );
  const activeReminders =
    sub.custom_reminder_offsets_min ?? profileQuery.data?.default_reminder_offsets_min ?? [];

  const modeTone: BadgeTone =
    sub.status === 'trial'
      ? 'trialQuarantine'
      : sub.deadline_mode === 'auto_renew'
        ? 'autoRenew'
        : 'manualExpiry';
  const iconName = resolveCategoryIconName(category?.icon_key) as keyof typeof Ionicons.glyphMap;

  const openMarkPaidModal = () => {
    setOverrideAmountText(String(sub.amount));
    setActionError(null);
    setMarkPaidModalOpen(true);
  };

  const handleConfirmMarkPaid = async () => {
    setActionError(null);
    const trimmed = overrideAmountText.trim();
    let parsedAmount: number | undefined;

    if (trimmed.length > 0) {
      const value = Number.parseFloat(trimmed);
      if (!Number.isFinite(value) || value < 0) {
        setActionError('Enter a valid non-negative amount.');
        return;
      }
      parsedAmount = value;
    }

    try {
      await markPaidMutation.mutateAsync({
        id: sub.id,
        body: {
          ...(parsedAmount !== undefined ? { amount: parsedAmount } : {}),
          occurred_at: new Date().toISOString(),
        },
      });
      setMarkPaidModalOpen(false);
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleTogglePause = async () => {
    setActionError(null);
    const nextStatus = sub.status === 'paused' ? 'active' : 'paused';
    try {
      await updateMutation.mutateAsync({ id: sub.id, body: { status: nextStatus } });
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleCancelConfirm = () => {
    Alert.alert(
      'Cancel this plan?',
      `Marks "${sub.title}" as canceled and stops deadline reminders. You can still review it under Canceled plans.`,
      [
        { text: 'Keep Tracking', style: 'cancel' },
        {
          text: 'Cancel Plan',
          style: 'destructive',
          onPress: () => {
            setActionError(null);
            void cancelMutation
              .mutateAsync({ id: sub.id })
              .catch((err) => setActionError(getReadableErrorMessage(err)));
          },
        },
      ],
    );
  };

  const handleDeleteConfirm = () => {
    Alert.alert(
      'Delete permanently?',
      `Remove "${sub.title}" and its schedule from Renewly? This cannot be undone.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteMutation
              .mutateAsync(sub.id)
              .then(() => navigation.goBack())
              .catch((err) => setActionError(getReadableErrorMessage(err)));
          },
        },
      ],
    );
  };

  const renderDetailRow = (label: string, value: string, isLast = false) => (
    <View
      style={[
        styles.detailRow,
        {
          borderBottomColor: colors.divider,
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
          paddingVertical: spacing.md,
        },
      ]}
    >
      <Text style={{ color: colors.textMuted, fontSize: fontSize.sm }}>{label}</Text>
      <Text
        style={{
          color: colors.textPrimary,
          fontSize: fontSize.sm,
          fontWeight: '700',
          flexShrink: 1,
          textAlign: 'right',
        }}
      >
        {value}
      </Text>
    </View>
  );

  return (
    <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          gap: spacing.lg,
          paddingBottom: spacing.xxxl,
        }}
      >
        {/* Receipt-Style Money Hero Header */}
        <Card style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
          <CategoryAvatar icon={iconName} tone={modeTone} size="lg" />

          <Text
            style={[
              styles.title,
              { color: colors.textPrimary, fontSize: fontSize.xl, marginTop: spacing.xs },
            ]}
          >
            {sub.title}
          </Text>

          <Text style={[styles.price, { color: colors.textPrimary, fontSize: fontSize.hero }]}>
            {formatMoney(sub.amount, sub.currency_code, currencyMap)}
          </Text>

          <Text style={{ color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' }}>
            {cycleLabel} · {category?.label ?? 'Plan'}
          </Text>

          <View style={[styles.badgesRow, { marginTop: spacing.sm }]}>
            <Badge
              tone={sub.deadline_mode === 'auto_renew' ? 'autoRenew' : 'manualExpiry'}
              label={
                sub.deadline_mode === 'auto_renew'
                  ? 'Cancel to stop charge'
                  : 'Top up to keep alive'
              }
            />
            {sub.status === 'trial' ? (
              <Badge tone="trialQuarantine" icon="flask-outline" label="Trial · Excluded from burn" />
            ) : (
              <Badge
                tone={sub.status === 'active' ? 'manualExpiry' : 'neutral'}
                label={sub.status.toUpperCase()}
              />
            )}
            {daysLeft !== null && (sub.status === 'active' || sub.status === 'trial') ? (
              <Badge
                tone={daysLeft < 0 ? 'urgent' : daysLeft <= 3 ? 'warning' : 'neutral'}
                icon="time-outline"
                label={formatCountdownLabel(daysLeft)}
              />
            ) : null}
          </View>
        </Card>

        {actionError ? (
          <View
            style={[
              styles.errorBox,
              {
                backgroundColor: colors.status.urgent.background,
                borderColor: colors.status.urgent.border,
                borderRadius: radius.md,
                padding: spacing.md,
              },
            ]}
          >
            <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>
              {actionError}
            </Text>
          </View>
        ) : null}

        {/* Tactile Actions */}
        <Card style={{ gap: spacing.sm }}>
          <Button
            label={
              sub.deadline_mode === 'manual_expiry'
                ? 'Mark Topped Up / Renewed'
                : 'Mark Paid & Advance Cycle'
            }
            icon="checkmark-done-outline"
            pill
            loading={markPaidMutation.isPending}
            onPress={openMarkPaidModal}
          />

          <View style={[styles.rowBtns, { gap: spacing.sm, marginTop: spacing.xs }]}>
            <Button
              label="Edit"
              icon="create-outline"
              variant="secondary"
              compact
              pill
              onPress={() => navigation.navigate('SubscriptionForm', { id: sub.id })}
              style={styles.flex}
            />
            {sub.status !== 'canceled' ? (
              <Button
                label={sub.status === 'paused' ? 'Resume' : 'Pause'}
                icon={sub.status === 'paused' ? 'play-outline' : 'pause-outline'}
                variant="outline"
                compact
                pill
                loading={updateMutation.isPending}
                onPress={() => void handleTogglePause()}
                style={styles.flex}
              />
            ) : null}
            {sub.status !== 'canceled' ? (
              <Button
                label="Cancel"
                icon="close-circle-outline"
                variant="outline"
                compact
                pill
                loading={cancelMutation.isPending}
                onPress={handleCancelConfirm}
                style={styles.flex}
              />
            ) : null}
          </View>

          {serviceItem?.manage_url || serviceItem?.cancel_guide_url ? (
            <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
              {serviceItem.manage_url ? (
                <Button
                  label={`Manage on ${serviceItem.name}`}
                  icon="open-outline"
                  variant="outline"
                  pill
                  onPress={() => void openSafeExternalUrl(serviceItem.manage_url, serviceItem.name)}
                />
              ) : null}
              {serviceItem.cancel_guide_url ? (
                <Button
                  label="Official Cancellation Guide"
                  icon="help-circle-outline"
                  variant="ghost"
                  compact
                  onPress={() =>
                    void openSafeExternalUrl(serviceItem.cancel_guide_url, 'cancellation guide')
                  }
                />
              ) : null}
            </View>
          ) : null}
        </Card>

        {/* Clean Grouped Inset Details */}
        <Card padded={false} style={{ paddingHorizontal: spacing.lg }}>
          {renderDetailRow(
            sub.status === 'trial' ? 'Trial ends' : 'Next deadline',
            formatShortDateTime(dueIso, timezone),
          )}
          {renderDetailRow(
            'Payment wallet',
            paymentSource
              ? `${paymentSource.label}${paymentSource.last_four ? ` (••••${paymentSource.last_four})` : ''}`
              : 'None linked',
          )}
          {renderDetailRow(
            'Linked SIM',
            linkedSim ? `${linkedSim.label} (${linkedSim.masked_number})` : 'None linked',
          )}
          {sub.data_allowance_gb !== null
            ? renderDetailRow('Data allowance', `${sub.data_allowance_gb} GB`)
            : null}
          {renderDetailRow('Rollover capable', sub.rollover_capable ? 'Yes' : 'No')}
          {renderDetailRow(
            'Reminders',
            activeReminders.length > 0
              ? activeReminders.map(formatReminderOffset).join(', ')
              : 'Disabled',
            !sub.notes,
          )}
          {sub.notes ? (
            <View style={{ paddingVertical: spacing.md }}>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginBottom: 4 }}>
                Notes
              </Text>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, lineHeight: 20 }}>
                {sub.notes}
              </Text>
            </View>
          ) : null}
        </Card>

        <Button
          label="Delete Plan"
          icon="trash-outline"
          variant="danger"
          pill
          loading={deleteMutation.isPending}
          onPress={handleDeleteConfirm}
        />
      </ScrollView>

      {/* Mark Paid / Price Override Modal */}
      <Modal
        visible={markPaidModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMarkPaidModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlayBackdrop }]}>
          <Pressable style={styles.flex} onPress={() => setMarkPaidModalOpen(false)} />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.xl,
                padding: spacing.lg,
                margin: spacing.lg,
                gap: spacing.md,
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Ionicons name="checkmark-circle-outline" size={22} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.lg }]}>
                Record Payment / Top-Up
              </Text>
            </View>

            <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }}>
              Logs today&apos;s payment and atomically advances the next deadline on the server.
              Update the amount below if the price changed.
            </Text>

            <TextField
              label={`Amount (${sub.currency_code})`}
              value={overrideAmountText}
              onChangeText={setOverrideAmountText}
              keyboardType="decimal-pad"
            />

            <View style={[styles.rowBtns, { gap: spacing.sm }]}>
              <Button
                label="Cancel"
                variant="outline"
                pill
                onPress={() => setMarkPaidModalOpen(false)}
                style={styles.flex}
              />
              <Button
                label="Confirm"
                pill
                loading={markPaidMutation.isPending}
                onPress={() => void handleConfirmMarkPaid()}
                style={styles.flex}
              />
            </View>
          </View>
          <Pressable style={styles.flex} onPress={() => setMarkPaidModalOpen(false)} />
        </View>
      </Modal>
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
  title: {
    fontWeight: '800',
    textAlign: 'center',
  },
  price: {
    fontWeight: '800',
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  rowBtns: {
    flexDirection: 'row',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  errorBox: {
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
  },
  modalCard: {
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
