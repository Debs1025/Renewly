import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import {
  Pressable,
  RefreshControl,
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
  usePaymentSourcesQuery,
  useProfileQuery,
  useSimCardsQuery,
  useSubscriptionsQuery,
} from '../api/queries';
import { Badge, type BadgeTone } from '../components/Badge';
import { Card } from '../components/Card';
import { CategoryAvatar } from '../components/CategoryAvatar';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineRetryBanner,
} from '../components/ScreenState';
import { SectionHeading } from '../components/SectionDivider';
import { TopUtilityPill } from '../components/TopUtilityPill';
import { cardShadow } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { Subscription } from '../types/api';
import {
  buildCurrencyMap,
  computeDaysUntil,
  formatCountdownLabel,
  formatCycleSummary,
  formatMoneyOrMasked,
  formatShortDate,
  resolveCategoryIconName,
} from '../utils/formatting';
import { type PlansFilter, useAppStore } from '../utils/store';

type RootNav = NativeStackNavigationProp<MainStackParamList>;

const SECONDARY_CHIPS: ReadonlyArray<{ key: PlansFilter; label: string }> = [
  { key: 'all', label: 'All Plans' },
  { key: 'trial', label: 'Free Trials' },
  { key: 'paused', label: 'Paused' },
  { key: 'canceled', label: 'Canceled' },
];

export function PlansPage() {
  const { colors, isDark, spacing, fontSize, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<RootNav>();

  const activeFilter = useAppStore((state) => state.plansFilter);
  const setPlansFilter = useAppStore((state) => state.setPlansFilter);
  const hideAmounts = useAppStore((state) => state.hideAmounts);

  const subscriptionsQuery = useSubscriptionsQuery();
  const bootstrapQuery = useBootstrapQuery();
  const simCardsQuery = useSimCardsQuery();
  const paymentSourcesQuery = usePaymentSourcesQuery();
  const profileQuery = useProfileQuery();

  const currencyMap = useMemo(
    () => buildCurrencyMap(bootstrapQuery.data?.currencies),
    [bootstrapQuery.data?.currencies],
  );
  const categoryMap = useMemo(
    () => new Map((bootstrapQuery.data?.categories ?? []).map((cat) => [cat.id, cat])),
    [bootstrapQuery.data?.categories],
  );
  const simMap = useMemo(
    () => new Map((simCardsQuery.data ?? []).map((sim) => [sim.id, sim])),
    [simCardsQuery.data],
  );
  const paymentSourceMap = useMemo(
    () => new Map((paymentSourcesQuery.data ?? []).map((src) => [src.id, src])),
    [paymentSourcesQuery.data],
  );

  const allPlans = subscriptionsQuery.data ?? [];

  const filterCounts = useMemo<Record<PlansFilter, number>>(
    () => ({
      all: allPlans.length,
      auto_renew: allPlans.filter((item) => item.deadline_mode === 'auto_renew').length,
      manual_expiry: allPlans.filter((item) => item.deadline_mode === 'manual_expiry').length,
      trial: allPlans.filter((item) => item.status === 'trial').length,
      paused: allPlans.filter((item) => item.status === 'paused').length,
      canceled: allPlans.filter((item) => item.status === 'canceled' || item.status === 'expired')
        .length,
    }),
    [allPlans],
  );

  const filteredPlans = useMemo(() => {
    switch (activeFilter) {
      case 'all':
        return allPlans;
      case 'auto_renew':
        return allPlans.filter((item) => item.deadline_mode === 'auto_renew');
      case 'manual_expiry':
        return allPlans.filter((item) => item.deadline_mode === 'manual_expiry');
      case 'trial':
        return allPlans.filter((item) => item.status === 'trial');
      case 'paused':
        return allPlans.filter((item) => item.status === 'paused');
      case 'canceled':
        return allPlans.filter((item) => item.status === 'canceled' || item.status === 'expired');
    }
  }, [allPlans, activeFilter]);

  const handleRefresh = () => {
    void subscriptionsQuery.refetch();
    void bootstrapQuery.refetch();
    void simCardsQuery.refetch();
    void paymentSourcesQuery.refetch();
  };

  if (subscriptionsQuery.isLoading && !subscriptionsQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading your plans..." />
      </SafeAreaView>
    );
  }

  if (subscriptionsQuery.isError && !subscriptionsQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load plans"
          message={getReadableErrorMessage(subscriptionsQuery.error)}
          onRetry={handleRefresh}
        />
      </SafeAreaView>
    );
  }

  const getStatusMeta = (item: Subscription): { label: string; tone: BadgeTone } => {
    switch (item.status) {
      case 'trial':
        return { label: 'Trial · Excluded', tone: 'trialQuarantine' };
      case 'paused':
        return { label: 'Paused', tone: 'neutral' };
      case 'canceled':
        return { label: 'Canceled', tone: 'neutral' };
      case 'expired':
        return { label: 'Expired', tone: 'urgent' };
      case 'active':
        return item.deadline_mode === 'auto_renew'
          ? { label: 'Auto-Renew', tone: 'autoRenew' }
          : { label: 'Prepaid', tone: 'manualExpiry' };
    }
  };

  const timezone = profileQuery.data?.timezone;

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 124, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={subscriptionsQuery.isRefetching}
            onRefresh={handleRefresh}
            tintColor={colors.heroAccent}
          />
        }
      >
        {/* Signature Curved Deep Forest Canopy matching Profile & Radar */}
        <View
          style={[
            styles.canopy,
            {
              backgroundColor: colors.heroBackground,
              paddingTop: Math.max(insets.top, 16) + spacing.sm,
              paddingHorizontal: spacing.xl,
              paddingBottom: 62,
              borderBottomLeftRadius: radius.canopy,
              borderBottomRightRadius: radius.canopy,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.canopyOrbTop, { backgroundColor: colors.heroOrb }]}
          />

          <View style={styles.headerBar}>
            <View>
              <Text
                style={{
                  color: colors.heroTextMuted,
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 1,
                }}
              >
                PORTFOLIO LEDGER
              </Text>
              <Text style={[styles.heading, { color: colors.heroText, fontSize: fontSize.xxl }]}>
                Plans & Promos
              </Text>
            </View>
            <TopUtilityPill variant="canopy" />
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.lg }}>
          {/* Overlapping Dual-Lens Mode Switcher straddling the curved seam */}
          <View style={[styles.dualLensRow, { gap: spacing.md, marginTop: -38 }]}>
            <Pressable
              onPress={() =>
                setPlansFilter(activeFilter === 'auto_renew' ? 'all' : 'auto_renew')
              }
              style={({ pressed }) => [
                styles.lensTile,
                cardShadow(colors.shadowColor, isDark),
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    activeFilter === 'auto_renew'
                      ? colors.status.autoRenew.icon
                      : colors.border,
                  borderWidth: activeFilter === 'auto_renew' ? 2 : 1,
                  borderRadius: radius.xl,
                  padding: spacing.md + 2,
                  opacity: pressed ? 0.92 : 1,
                },
              ]}
            >
              <View style={styles.lensTop}>
                <View
                  style={[styles.lensDot, { backgroundColor: colors.status.autoRenew.icon }]}
                />
                <Text
                  style={{
                    color: colors.status.autoRenew.text,
                    fontSize: 10,
                    fontWeight: '800',
                    letterSpacing: 0.7,
                  }}
                >
                  STOP-CHARGE
                </Text>
              </View>
              <Text
                style={[styles.lensCount, { color: colors.textPrimary, fontSize: fontSize.xxl }]}
              >
                {filterCounts.auto_renew}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }}>
                Auto-Renew
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                setPlansFilter(activeFilter === 'manual_expiry' ? 'all' : 'manual_expiry')
              }
              style={({ pressed }) => [
                styles.lensTile,
                cardShadow(colors.shadowColor, isDark),
                {
                  backgroundColor: colors.surface,
                  borderColor:
                    activeFilter === 'manual_expiry' ? colors.primary : colors.border,
                  borderWidth: activeFilter === 'manual_expiry' ? 2 : 1,
                  borderRadius: radius.xl,
                  padding: spacing.md + 2,
                  opacity: pressed ? 0.92 : 1,
                },
              ]}
            >
              <View style={styles.lensTop}>
                <View style={[styles.lensDot, { backgroundColor: colors.primary }]} />
                <Text
                  style={{
                    color: colors.primaryText,
                    fontSize: 10,
                    fontWeight: '800',
                    letterSpacing: 0.7,
                  }}
                >
                  KEEP-ALIVE
                </Text>
              </View>
              <Text
                style={[styles.lensCount, { color: colors.textPrimary, fontSize: fontSize.xxl }]}
              >
                {filterCounts.manual_expiry}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '600' }}>
                Prepaid / Promos
              </Text>
            </Pressable>
          </View>

          {/* Secondary Filter Ribbon */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: spacing.sm }}
            style={styles.filterScroll}
          >
            {SECONDARY_CHIPS.map((chip) => {
              const active = activeFilter === chip.key;
              const count = filterCounts[chip.key];
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => setPlansFilter(chip.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                      borderRadius: radius.pill,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.textInverse : colors.textSecondary,
                      fontSize: fontSize.xs,
                      fontWeight: '700',
                    }}
                  >
                    {chip.label} · {count}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {subscriptionsQuery.isError ? (
            <OfflineRetryBanner
              message={getReadableErrorMessage(subscriptionsQuery.error)}
              onRetry={handleRefresh}
            />
          ) : null}

          <SectionHeading
            kicker="TRACKED ITEMS"
            title={
              activeFilter === 'all'
                ? 'All Subscriptions & Promos'
                : activeFilter === 'auto_renew'
                  ? 'Auto-Renew Subscriptions'
                  : activeFilter === 'manual_expiry'
                    ? 'Prepaid & Manual Expiries'
                    : `${activeFilter.charAt(0).toUpperCase()}${activeFilter.slice(1)} Plans`
            }
            rightText={`${filteredPlans.length} shown`}
          />

          {filteredPlans.length === 0 ? (
            <Card>
              <EmptyState
                icon="layers-outline"
                title={activeFilter === 'all' ? 'No plans added yet' : 'No plans in this filter'}
                description={
                  activeFilter === 'all'
                    ? 'Tap the + button below to add your first subscription or prepaid promo.'
                    : 'Switch filter pills or tap either card above to view your other items.'
                }
                actionLabel="Add Plan"
                onAction={() => navigation.navigate('SubscriptionForm')}
              />
            </Card>
          ) : (
            <View style={{ gap: spacing.md }}>
              {filteredPlans.map((item) => {
                const statusMeta = getStatusMeta(item);
                const stripeColor = colors.status[statusMeta.tone].icon;
                const dueIso =
                  item.status === 'trial' && item.trial_ends_at
                    ? item.trial_ends_at
                    : item.next_due_at;
                const daysLeft = computeDaysUntil(dueIso);
                const category = categoryMap.get(item.category_id);
                const iconName = resolveCategoryIconName(
                  category?.icon_key,
                ) as keyof typeof Ionicons.glyphMap;
                const linkedSim = item.sim_card_id ? simMap.get(item.sim_card_id) : undefined;
                const linkedPayment = item.payment_source_id
                  ? paymentSourceMap.get(item.payment_source_id)
                  : undefined;
                const cycleText = formatCycleSummary(
                  item.billing_cycle_code,
                  item.custom_unit,
                  item.custom_interval,
                  bootstrapQuery.data?.billing_cycles,
                );
                const countdownTone: BadgeTone =
                  daysLeft !== null && daysLeft < 0
                    ? 'urgent'
                    : daysLeft !== null && daysLeft <= 3
                      ? 'warning'
                      : 'manualExpiry';

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => navigation.navigate('SubscriptionDetail', { id: item.id })}
                    style={({ pressed }) => [
                      styles.ticketRow,
                      cardShadow(colors.shadowColor, isDark),
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        borderRadius: radius.lg,
                        opacity: pressed ? 0.92 : 1,
                        transform: [{ scale: pressed ? 0.99 : 1 }],
                      },
                    ]}
                  >
                    <View style={[styles.leftStripe, { backgroundColor: stripeColor }]} />
                    <View style={[styles.ticketBody, { padding: spacing.md + 2 }]}>
                      <CategoryAvatar icon={iconName} tone={statusMeta.tone} size="md" />
                      <View style={styles.middleCol}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.itemTitle,
                            { color: colors.textPrimary, fontSize: fontSize.md },
                          ]}
                        >
                          {item.title}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}
                        >
                          {cycleText} · {formatShortDate(dueIso, timezone)}
                        </Text>

                        <View style={[styles.badgeRow, { marginTop: 6, gap: 5 }]}>
                          <Badge tone={statusMeta.tone} label={statusMeta.label} />
                          {item.rollover_capable ? (
                            <Badge tone="manualExpiry" icon="infinite-outline" label="Rollover" />
                          ) : null}
                        </View>

                        {linkedSim || linkedPayment ? (
                          <View style={[styles.metaRow, { marginTop: 6, gap: spacing.md }]}>
                            {linkedSim ? (
                              <View style={styles.metaItem}>
                                <Ionicons
                                  name="hardware-chip-outline"
                                  size={12}
                                  color={colors.textMuted}
                                />
                                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                                  {linkedSim.label}
                                </Text>
                              </View>
                            ) : null}
                            {linkedPayment ? (
                              <View style={styles.metaItem}>
                                <Ionicons name="wallet-outline" size={12} color={colors.textMuted} />
                                <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                                  {linkedPayment.label}
                                  {linkedPayment.last_four ? ` · ${linkedPayment.last_four}` : ''}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.rightCol}>
                        <Text
                          style={[styles.price, { color: colors.textPrimary, fontSize: fontSize.md }]}
                        >
                          {formatMoneyOrMasked(
                            item.amount,
                            item.currency_code,
                            currencyMap,
                            hideAmounts,
                          )}
                        </Text>
                        {daysLeft !== null &&
                        (item.status === 'active' || item.status === 'trial') ? (
                          <View style={{ marginTop: 6 }}>
                            <Badge tone={countdownTone} label={formatCountdownLabel(daysLeft)} />
                          </View>
                        ) : null}
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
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
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heading: {
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  dualLensRow: {
    flexDirection: 'row',
  },
  lensTile: {
    flex: 1,
    gap: 4,
  },
  lensTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lensDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  lensCount: {
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  filterScroll: {
    flexGrow: 0,
  },
  chip: {
    borderWidth: 1,
  },
  ticketRow: {
    flexDirection: 'row',
    borderWidth: 1,
    overflow: 'hidden',
  },
  leftStripe: {
    width: 5,
  },
  ticketBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  middleCol: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    fontWeight: '700',
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  price: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
