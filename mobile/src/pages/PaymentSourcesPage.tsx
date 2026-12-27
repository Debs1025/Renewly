import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getReadableErrorMessage } from '../api/client';
import {
  useBootstrapQuery,
  useCreatePaymentSourceMutation,
  useDeletePaymentSourceMutation,
  usePaymentSourcesQuery,
  useProfileQuery,
  useUpdatePaymentSourceMutation,
} from '../api/queries';
import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { CategoryAvatar } from '../components/CategoryAvatar';
import { PickerSheet } from '../components/PickerSheet';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineRetryBanner,
} from '../components/ScreenState';
import { TextField } from '../components/TextField';
import { TopUtilityPill } from '../components/TopUtilityPill';
import { useTheme } from '../theme/useTheme';
import {
  createPaymentSourceBodySchema,
  type PaymentSource,
  type PaymentSourceType,
  updatePaymentSourceBodySchema,
} from '../types/api';

const SOURCE_TYPES: ReadonlyArray<{
  value: PaymentSourceType;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { value: 'card', label: 'Card', icon: 'card-outline' },
  { value: 'e_wallet', label: 'E-Wallet', icon: 'wallet-outline' },
  { value: 'store_balance', label: 'Store Balance', icon: 'bag-handle-outline' },
  { value: 'airtime_load', label: 'Airtime Load', icon: 'phone-portrait-outline' },
  { value: 'bank', label: 'Bank Account', icon: 'business-outline' },
  { value: 'cash', label: 'Cash', icon: 'cash-outline' },
];

export function PaymentSourcesPage() {
  const { colors, spacing, fontSize, radius } = useTheme();
  const insets = useSafeAreaInsets();

  const paymentSourcesQuery = usePaymentSourcesQuery();
  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();

  const createMutation = useCreatePaymentSourceMutation();
  const updateMutation = useUpdatePaymentSourceMutation();
  const deleteMutation = useDeletePaymentSourceMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<PaymentSource | null>(null);
  const [label, setLabel] = useState('');
  const [sourceType, setSourceType] = useState<PaymentSourceType>('card');
  const [currencyCode, setCurrencyCode] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const currencyOptions = useMemo(
    () =>
      (bootstrapQuery.data?.currencies ?? []).map((currency) => ({
        value: currency.code,
        label: `${currency.code} (${currency.symbol})`,
        subtitle: currency.name,
      })),
    [bootstrapQuery.data?.currencies],
  );

  const openCreateModal = () => {
    setEditingSource(null);
    setLabel('');
    setSourceType('card');
    setCurrencyCode(
      profileQuery.data?.base_currency_code ?? bootstrapQuery.data?.currencies[0]?.code ?? '',
    );
    setLastFour('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (source: PaymentSource) => {
    setEditingSource(source);
    setLabel(source.label);
    setSourceType(source.source_type);
    setCurrencyCode(source.currency_code);
    setLastFour(source.last_four ?? '');
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);

    const payload = {
      label: label.trim(),
      source_type: sourceType,
      currency_code: currencyCode,
      last_four: lastFour.trim().length > 0 ? lastFour.trim() : null,
    };

    const schema = editingSource ? updatePaymentSourceBodySchema : createPaymentSourceBodySchema;
    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Please check your payment source fields.');
      return;
    }

    try {
      if (editingSource) {
        await updateMutation.mutateAsync({ id: editingSource.id, body: parsed.data });
      } else {
        await createMutation.mutateAsync(createPaymentSourceBodySchema.parse(payload));
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(getReadableErrorMessage(err));
    }
  };

  const handleDelete = (source: PaymentSource) => {
    Alert.alert(
      'Delete wallet?',
      `Remove "${source.label}"? Subscriptions linked to it will remain but become unlinked.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void deleteMutation
              .mutateAsync(source.id)
              .catch((err) => Alert.alert('Delete Failed', getReadableErrorMessage(err)));
          },
        },
      ],
    );
  };

  if (paymentSourcesQuery.isLoading && !paymentSourcesQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading wallets..." />
      </SafeAreaView>
    );
  }

  if (paymentSourcesQuery.isError && !paymentSourcesQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load wallets"
          message={getReadableErrorMessage(paymentSourcesQuery.error)}
          onRetry={() => void paymentSourcesQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const sources = paymentSourcesQuery.data ?? [];

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 124, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={paymentSourcesQuery.isRefetching}
            onRefresh={() => void paymentSourcesQuery.refetch()}
            tintColor={colors.heroAccent}
          />
        }
      >
        {/* Signature Curved Deep Forest Canopy */}
        <View
          style={[
            styles.canopy,
            {
              backgroundColor: colors.heroBackground,
              paddingTop: Math.max(insets.top, 16) + spacing.sm,
              paddingHorizontal: spacing.xl,
              paddingBottom: 56,
              borderBottomLeftRadius: radius.canopy,
              borderBottomRightRadius: radius.canopy,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.canopyOrbTop, { backgroundColor: colors.heroOrb }]}
          />

          <View style={styles.pageHeader}>
            <View style={styles.flex}>
              <Text
                style={{
                  color: colors.heroTextMuted,
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 1,
                }}
              >
                NON-CUSTODIAL LABELS
              </Text>
              <Text style={[styles.heading, { color: colors.heroText, fontSize: fontSize.xxl }]}>
                Wallets
              </Text>
              <Text style={{ color: colors.heroTextMuted, fontSize: fontSize.xs, marginTop: 3 }}>
                Optional last 4 digits only — never stores full card numbers.
              </Text>
            </View>
            <TopUtilityPill variant="canopy" />
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md, marginTop: -28 }}>
          <Button
            label="Add Wallet"
            icon="add-circle-outline"
            pill
            onPress={openCreateModal}
          />

          {paymentSourcesQuery.isError ? (
            <OfflineRetryBanner
              message={getReadableErrorMessage(paymentSourcesQuery.error)}
              onRetry={() => void paymentSourcesQuery.refetch()}
            />
          ) : null}

          {sources.length === 0 ? (
            <Card>
              <EmptyState
                icon="wallet-outline"
                title="No wallets added yet"
                description="Add cards, e-wallets, store balances, or airtime load sources to see which balance each plan charges."
                actionLabel="Add Wallet"
                onAction={openCreateModal}
              />
            </Card>
          ) : (
            sources.map((item) => {
              const meta = SOURCE_TYPES.find((t) => t.value === item.source_type);
              return (
                <Card key={item.id}>
                  <View style={styles.itemRow}>
                    <CategoryAvatar
                      icon={meta?.icon ?? 'wallet-outline'}
                      tone="manualExpiry"
                      size="md"
                    />

                    <View style={styles.flex}>
                      <Text
                        style={{ color: colors.textPrimary, fontSize: fontSize.md, fontWeight: '700' }}
                      >
                        {item.label}
                      </Text>
                      <View style={[styles.badgesRow, { marginTop: 5 }]}>
                        <Badge tone="neutral" label={meta?.label ?? item.source_type} />
                        <Badge tone="manualExpiry" label={item.currency_code} />
                        {item.last_four ? (
                          <Badge tone="neutral" label={`•••• ${item.last_four}`} />
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.itemActions}>
                      <Pressable onPress={() => openEditModal(item)} hitSlop={8}>
                        <Ionicons name="create-outline" size={20} color={colors.textSecondary} />
                      </Pressable>
                      <Pressable onPress={() => handleDelete(item)} hitSlop={8}>
                        <Ionicons name="trash-outline" size={20} color={colors.status.urgent.icon} />
                      </Pressable>
                    </View>
                  </View>
                </Card>
              );
            })
          )}
        </View>
      </ScrollView>

      <Modal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <KeyboardAvoidingView
          style={[styles.modalBackdrop, { backgroundColor: colors.overlayBackdrop }]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Pressable style={styles.flex} onPress={() => setModalOpen(false)} />
          <SafeAreaView
            edges={['bottom']}
            style={[
              styles.modalSheet,
              {
                backgroundColor: colors.surface,
                borderTopLeftRadius: radius.xl,
                borderTopRightRadius: radius.xl,
                padding: spacing.lg,
                gap: spacing.md,
              },
            ]}
          >
            <View style={styles.topRow}>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.lg, fontWeight: '800' }}>
                {editingSource ? 'Edit Wallet' : 'Add Wallet'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            <TextField
              label="Label"
              value={label}
              onChangeText={setLabel}
              placeholder="e.g. GCash, BPI Visa, Globe Load"
            />

            <View style={{ gap: spacing.xs + 2 }}>
              <Text style={{ color: colors.textPrimary, fontSize: fontSize.sm, fontWeight: '600' }}>
                Source type
              </Text>
              <View style={styles.chipRow}>
                {SOURCE_TYPES.map((opt) => {
                  const active = sourceType === opt.value;
                  return (
                    <Pressable
                      key={opt.value}
                      onPress={() => setSourceType(opt.value)}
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

            <View style={[styles.twoCol, { gap: spacing.md }]}>
              <View style={styles.flex}>
                <PickerSheet
                  label="Currency"
                  selectedValue={currencyCode || null}
                  options={currencyOptions}
                  onSelect={(val) => setCurrencyCode(val ?? '')}
                  searchable
                />
              </View>
              <TextField
                label="Last 4 digits (optional)"
                value={lastFour}
                onChangeText={setLastFour}
                placeholder="1234"
                maxLength={4}
                keyboardType="number-pad"
                containerStyle={styles.flex}
              />
            </View>

            {formError ? (
              <Text style={{ color: colors.status.urgent.text, fontSize: fontSize.xs }}>
                {formError}
              </Text>
            ) : null}

            <Button
              label={editingSource ? 'Save Changes' : 'Save Wallet'}
              pill
              loading={isSaving}
              onPress={() => void handleSave()}
            />
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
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
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  heading: {
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '88%',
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
});
