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
  useDeleteSimCardMutation,
  useProfileQuery,
  useSimCardQuery,
  useSubscriptionsQuery,
  useUpdateSimCardMutation,
} from '../api/queries';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { ErrorState, LoadingState } from '../components/ScreenState';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import {
  buildCurrencyMap,
  computeDaysUntil,
  formatCountdownLabel,
  formatMoney,
  formatShortDate,
} from '../utils/formatting';
import { openSafeExternalUrl } from '../utils/safeLinking';

type Props = NativeStackScreenProps<MainStackParamList, 'SimDetail'>;

export function SimDetailPage({ route, navigation }: Props) {
  const { id } = route.params;
  const { colors, spacing, fontSize, radius } = useTheme();

  const simQuery = useSimCardQuery(id);
  const linkedPromosQuery = useSubscriptionsQuery({ sim_card_id: id });
  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();

  const updateSimMutation = useUpdateSimCardMutation();
  const deleteSimMutation = useDeleteSimCardMutation();

  const [carrierExpanded, setCarrierExpanded] = useState(false);
  const [logLoadModalOpen, setLogLoadModalOpen] = useState(false);
  const [newBalanceText, setNewBalanceText] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const currencyMap = useMemo(
    () => buildCurrencyMap(bootstrapQuery.data?.currencies),
    [bootstrapQuery.data?.currencies],
  );

  if (simQuery.isLoading && !simQuery.data) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading SIM details..." />
      </SafeAreaView>
    );
  }

  if (simQuery.isError || !simQuery.data) {
    return (
      <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load SIM card"
          message={getReadableErrorMessage(simQuery.error)}
          onRetry={() => void simQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const sim = simQuery.data;
  const timezone = profileQuery.data?.timezone;
  const loadDays = computeDaysUntil(sim.load_expires_at);
  const cutoffDays = computeDaysUntil(sim.sim_deactivation_at);
  const activePromos = (linkedPromosQuery.data ?? []).filter(
    (item) => item.status === 'active' || item.status === 'trial',
  );

  const openLogLoadModal = () => {
    setNewBalanceText(sim.regular_load_balance !== null ? String(sim.regular_load_balance) : '');
    setActionError(null);
    setLogLoadModalOpen(true);
  };

  const handleConfirmLogLoad = async () => {
    setActionError(null);
    let parsedBalance: number | null | undefined;
    if (newBalanceText.trim().length > 0) {
      const value = Number.parseFloat(newBalanceText.trim());
      if (!Number.isFinite(value) || value < 0) {
        setActionError('Enter a valid non-negative balance.');
        return;
      }
      parsedBalance = value;
    }

    const nowIso = new Date().toISOString();
    try {
      await updateSimMutation.mutateAsync({
        id: sim.id,
        body: {
          last_regular_load_at: nowIso,
          last_paid_activity_at: nowIso,
          ...(parsedBalance !== undefined ? { regular_load_balance: parsedBalance } : {}),
        },
      });
      setLogLoadModalOpen(false);
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleLogPaidActivity = async () => {
    setActionError(null);
    try {
      await updateSimMutation.mutateAsync({
        id: sim.id,
        body: { last_paid_activity_at: new Date().toISOString() },
      });
    } catch (err) {
      setActionError(getReadableErrorMessage(err));
    }
  };

  const handleDeleteConfirm = () => {
    Alert.alert(
      'Delete SIM card?',
      `Remove "${sim.label}" from Renewly? Linked promos will remain but become unlinked from this SIM.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteSimMutation
              .mutateAsync(sim.id)
              .then(() => navigation.goBack())
              .catch((err) => setActionError(getReadableErrorMessage(err)));
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView edges={['bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl }}>
        <Card style={{ gap: spacing.sm }}>
          <View style={styles.headerRow}>
            <View style={styles.flex}>
              <Text style={[styles.title, { color: colors.textPrimary, fontSize: fontSize.xl }]}>
                {sim.label}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, marginTop: 2 }}>
                {sim.carrier_rule.display_name} · {sim.masked_number}
              </Text>
            </View>
            <Button
              label="Edit"
              icon="create-outline"
              variant="outline"
              compact
              onPress={() => navigation.navigate('SimForm', { id: sim.id })}
            />
          </View>

          <View style={styles.badgeRow}>
            {sim.is_primary_otp ? (
              <Badge tone="primaryOtp" icon="shield-checkmark-outline" label="Primary OTP SIM" />
            ) : (
              <Badge tone="neutral" label="Secondary SIM" />
            )}
            {sim.regular_load_balance !== null ? (
              <Badge
                tone="manualExpiry"
                label={`Balance: ${formatMoney(sim.regular_load_balance, sim.currency_code, currencyMap)}`}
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

        {/* Regular Load & SIM Inactivity Clocks */}
        <Card style={{ gap: spacing.md }}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
            SIM safety clocks
          </Text>

          <View style={[styles.clockRow, { borderBottomColor: colors.divider, paddingBottom: spacing.md }]}>
            <View style={styles.flex}>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }}>
                REGULAR LOAD EXPIRY
              </Text>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '700', marginTop: 2 }}>
                {formatShortDate(sim.load_expires_at, timezone)}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>
                Last load: {formatShortDate(sim.last_regular_load_at, timezone)}
              </Text>
            </View>
            <Badge
              tone={loadDays !== null && loadDays <= 7 ? 'urgent' : 'manualExpiry'}
              label={loadDays !== null ? formatCountdownLabel(loadDays) : 'Not tracked'}
            />
          </View>

          <View style={styles.clockRow}>
            <View style={styles.flex}>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }}>
                SIM INACTIVITY CUTOFF
              </Text>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '700', marginTop: 2 }}>
                {formatShortDate(sim.sim_deactivation_at, timezone)}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>
                Last paid activity: {formatShortDate(sim.last_paid_activity_at, timezone)}
              </Text>
            </View>
            <Badge
              tone={cutoffDays !== null && cutoffDays <= 14 ? 'urgent' : 'primaryOtp'}
              label={cutoffDays !== null ? formatCountdownLabel(cutoffDays) : 'Not tracked'}
            />
          </View>

          <View style={[styles.rowBtns, { gap: spacing.sm, marginTop: spacing.xs }]}>
            <Button
              label="Log Regular Load"
              icon="flash-outline"
              loading={updateSimMutation.isPending}
              onPress={openLogLoadModal}
              style={styles.flex}
            />
            <Button
              label="Log Paid Activity"
              icon="checkmark-circle-outline"
              variant="secondary"
              loading={updateSimMutation.isPending}
              onPress={() => void handleLogPaidActivity()}
              style={styles.flex}
            />
          </View>
        </Card>

        {/* Linked Promos (Clock #1) */}
        <Card style={{ gap: spacing.md }}>
          <View style={styles.headerRow}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
              Linked active promos ({activePromos.length})
            </Text>
            <Button
              label="Add Promo"
              icon="add"
              variant="secondary"
              compact
              onPress={() =>
                navigation.navigate('SubscriptionForm', {
                  prefillSimCardId: sim.id,
                  prefillDeadlineMode: 'manual_expiry',
                })
              }
            />
          </View>

          {activePromos.length === 0 ? (
            <Text style={{ color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 }}>
              No active data or call promos linked to this SIM yet.
            </Text>
          ) : (
            activePromos.map((promo) => {
              const days = computeDaysUntil(promo.next_due_at);
              return (
                <Pressable
                  key={promo.id}
                  onPress={() => navigation.navigate('SubscriptionDetail', { id: promo.id })}
                  style={[
                    styles.promoItem,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      borderRadius: radius.md,
                      padding: spacing.md,
                    },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700', fontSize: fontSize.sm }}>
                      {promo.title}
                    </Text>
                    <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>
                      Expires {formatShortDate(promo.next_due_at, timezone)} ·{' '}
                      {formatMoney(promo.amount, promo.currency_code, currencyMap)}
                    </Text>
                  </View>
                  {days !== null ? (
                    <Badge
                      tone={days <= 1 ? 'urgent' : 'manualExpiry'}
                      label={formatCountdownLabel(days)}
                    />
                  ) : null}
                </Pressable>
              );
            })
          )}
        </Card>

        {/* Expandable Carrier Rule Info */}
        <Card style={{ gap: spacing.md }}>
          <Pressable
            onPress={() => setCarrierExpanded((prev) => !prev)}
            style={styles.headerRow}
          >
            <View style={styles.titleWithIcon}>
              <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.md }]}>
                Carrier Rule Info ({sim.carrier_rule.display_name})
              </Text>
            </View>
            <Ionicons
              name={carrierExpanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={colors.textMuted}
            />
          </Pressable>

          {carrierExpanded ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }}>
                {sim.carrier_rule.sim_rule_notes}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs }}>
                Load validity: {sim.carrier_rule.regular_load_validity_days} days · Inactivity
                cutoff: {sim.carrier_rule.sim_inactivity_days} days
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs }}>
                Informational estimate — last verified{' '}
                {formatShortDate(sim.carrier_rule.last_verified_at, timezone)}.
              </Text>

              <View style={[styles.rowBtns, { gap: spacing.sm, marginTop: spacing.xs }]}>
                {sim.carrier_rule.deep_link_url ? (
                  <Button
                    label="Open Carrier App"
                    icon="open-outline"
                    variant="secondary"
                    compact
                    onPress={() =>
                      void openSafeExternalUrl(
                        sim.carrier_rule.deep_link_url,
                        sim.carrier_rule.display_name,
                      )
                    }
                    style={styles.flex}
                  />
                ) : null}
                <Button
                  label="Official Terms"
                  icon="globe-outline"
                  variant="outline"
                  compact
                  onPress={() =>
                    void openSafeExternalUrl(
                      sim.carrier_rule.source_url,
                      `${sim.carrier_rule.display_name} terms`,
                    )
                  }
                  style={styles.flex}
                />
              </View>
            </View>
          ) : null}
        </Card>

        {sim.notes ? (
          <Card style={{ gap: spacing.xs }}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.sm }]}>
              Notes
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }}>
              {sim.notes}
            </Text>
          </Card>
        ) : null}

        <Button
          label="Delete SIM Card"
          icon="trash-outline"
          variant="danger"
          loading={deleteSimMutation.isPending}
          onPress={handleDeleteConfirm}
        />
      </ScrollView>

      {/* Log Regular Load Modal */}
      <Modal
        visible={logLoadModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogLoadModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: colors.overlayBackdrop }]}>
          <Pressable style={styles.flex} onPress={() => setLogLoadModalOpen(false)} />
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
            <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: fontSize.lg }]}>
              Log Regular Load Top-Up
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }}>
              Resets both your regular load validity clock and SIM paid-activity cutoff to today.
            </Text>
            <TextField
              label={`Updated regular load balance (${sim.currency_code}, optional)`}
              value={newBalanceText}
              onChangeText={setNewBalanceText}
              placeholder="e.g. 100"
              keyboardType="decimal-pad"
            />
            <View style={[styles.rowBtns, { gap: spacing.sm }]}>
              <Button
                label="Cancel"
                variant="outline"
                onPress={() => setLogLoadModalOpen(false)}
                style={styles.flex}
              />
              <Button
                label="Save Top-Up"
                loading={updateSimMutation.isPending}
                onPress={() => void handleConfirmLogLoad()}
                style={styles.flex}
              />
            </View>
          </View>
          <Pressable style={styles.flex} onPress={() => setLogLoadModalOpen(false)} />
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  title: {
    fontWeight: '800',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  clockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderBottomWidth: 1,
  },
  rowBtns: {
    flexDirection: 'row',
  },
  promoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderWidth: 1,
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
});
