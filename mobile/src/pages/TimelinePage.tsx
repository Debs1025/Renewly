import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MainStackParamList } from '../AppNavigator';
import { getReadableErrorMessage } from '../api/client';
import { useBootstrapQuery, useDashboardQuery, useProfileQuery } from '../api/queries';
import { Card } from '../components/Card';
import { PaydayCard } from '../components/PaydayCard';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineRetryBanner,
} from '../components/ScreenState';
import { SectionHeading } from '../components/SectionDivider';
import { StaleRateBanner } from '../components/StaleRateBanner';
import { TimelineRow } from '../components/TimelineRow';
import { TopUtilityPill } from '../components/TopUtilityPill';
import { useTheme } from '../theme/useTheme';
import type { TimelineItem } from '../types/api';
import { buildCurrencyMap, formatMoneyOrMasked } from '../utils/formatting';
import { useAppStore } from '../utils/store';

type RootNav = NativeStackNavigationProp<MainStackParamList>;

export function TimelinePage() {
  const { colors, spacing, fontSize, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<RootNav>();

  const hideAmounts = useAppStore((state) => state.hideAmounts);

  const dashboardQuery = useDashboardQuery();
  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();

  const currencyMap = useMemo(
    () => buildCurrencyMap(bootstrapQuery.data?.currencies),
    [bootstrapQuery.data?.currencies],
  );

  const dashboard = dashboardQuery.data;
  const isRefreshing = dashboardQuery.isRefetching || bootstrapQuery.isRefetching;

  const handleRefresh = () => {
    void dashboardQuery.refetch();
    void bootstrapQuery.refetch();
    void profileQuery.refetch();
  };

  // Free trials are excluded from burn totals; count ending trials for the expandable Payday card.
  const trialsEndingBeforePayday = useMemo(() => {
    if (!dashboard?.payday_forecast) {
      return 0;
    }
    const cutoffMs = Date.parse(dashboard.payday_forecast.next_payday_at);
    if (Number.isNaN(cutoffMs)) {
      return 0;
    }
    return dashboard.timeline.filter(
      (item) => item.entity_type === 'trial' && Date.parse(item.deadline_at) < cutoffMs,
    ).length;
  }, [dashboard]);

  const handleTimelinePress = (item: TimelineItem) => {
    if (item.entity_type === 'sim_load' || item.entity_type === 'sim_deactivation') {
      navigation.navigate('SimDetail', { id: item.entity_id });
      return;
    }
    navigation.navigate('SubscriptionDetail', { id: item.entity_id });
  };

  if (dashboardQuery.isLoading && !dashboard) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading your radar..." />
      </SafeAreaView>
    );
  }

  if (dashboardQuery.isError && !dashboard) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load dashboard"
          message={getReadableErrorMessage(dashboardQuery.error)}
          onRetry={handleRefresh}
        />
      </SafeAreaView>
    );
  }

  const greetingName = profileQuery.data?.display_name?.trim();
  const baseCurrency =
    dashboard?.base_currency_code ?? profileQuery.data?.base_currency_code ?? null;
  const totals = dashboard?.totals ?? null;
  const timeline = dashboard?.timeline ?? [];
  const hasPaydayBridge = Boolean(dashboard?.payday_forecast);

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 124 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={colors.heroAccent}
          />
        }
      >
        {/* ZONE 1: Calm, Lush Curved Deep Forest Canopy with Top-Right Utility Pill */}
        <View
          style={[
            styles.canopy,
            {
              backgroundColor: colors.heroBackground,
              paddingTop: Math.max(insets.top, 16) + spacing.sm,
              paddingHorizontal: spacing.xl,
              paddingBottom: hasPaydayBridge ? 66 : spacing.xxl,
              borderBottomLeftRadius: radius.canopy,
              borderBottomRightRadius: radius.canopy,
            },
          ]}
        >
          <View
            pointerEvents="none"
            style={[styles.canopyOrbTop, { backgroundColor: colors.heroOrb }]}
          />
          <View
            pointerEvents="none"
            style={[styles.canopyOrbBottom, { backgroundColor: colors.heroSurface }]}
          />

          <View style={styles.canopyTopRow}>
            <View style={styles.greetingLeft}>
              <View
                style={[
                  styles.logoPill,
                  {
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.heroAccent,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Image
                  source={require('../../assets/renewly-logo.png') as number}
                  style={styles.logoMark}
                  resizeMode="contain"
                />
              </View>
              <View>
                <Text style={[styles.canopyGreeting, { color: colors.heroText, fontSize: fontSize.lg }]}>
                  {greetingName ? `Hi, ${greetingName}` : 'Renewly'}
                </Text>
                {baseCurrency ? (
                  <Text style={{ color: colors.heroTextMuted, fontSize: 11, fontWeight: '700' }}>
                    {baseCurrency} · Privacy Radar
                  </Text>
                ) : null}
              </View>
            </View>

            <TopUtilityPill variant="canopy" />
          </View>

          {/* Single calm focal burn number */}
          <View style={{ marginTop: spacing.xxl }}>
            <Text style={{ color: colors.heroTextMuted, fontSize: fontSize.xs, fontWeight: '700' }}>
              Monthly Burn
            </Text>
            <Text
              style={[
                styles.heroBurnAmount,
                { color: colors.heroText, fontSize: fontSize.hero, marginTop: 4 },
              ]}
            >
              {totals
                ? formatMoneyOrMasked(
                    totals.active_monthly_burn,
                    baseCurrency,
                    currencyMap,
                    hideAmounts,
                  )
                : '—'}
            </Text>
            <Text style={{ color: colors.heroTextMuted, fontSize: fontSize.xs, marginTop: 6 }}>
              {totals
                ? `${totals.active_subscription_count} active · ${formatMoneyOrMasked(
                    totals.active_yearly_burn,
                    baseCurrency,
                    currencyMap,
                    hideAmounts,
                  )} / yr${
                    totals.quarantined_trial_count > 0
                      ? ` · ${totals.quarantined_trial_count} trial excluded`
                      : ''
                  }`
                : 'Track subscriptions, promos & SIMs'}
            </Text>
          </View>
        </View>

        {/* Breathable Sage-Mint Body Canvas */}
        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.xl }}>
          {/* ZONE 2: Single Overlapping Payday Strip (tap to expand Stop-Charge vs Keep-Alive) */}
          {dashboard?.payday_forecast ? (
            <View style={{ marginTop: -44 }}>
              <PaydayCard
                forecast={dashboard.payday_forecast}
                baseCurrencyCode={baseCurrency}
                timezone={dashboard.timezone}
                trialsEndingBeforePayday={trialsEndingBeforePayday}
                currencyMap={currencyMap}
                hideAmounts={hideAmounts}
              />
            </View>
          ) : null}

          {dashboardQuery.isError ? (
            <OfflineRetryBanner
              message={`Showing cached timeline. ${getReadableErrorMessage(dashboardQuery.error)}`}
              onRetry={handleRefresh}
            />
          ) : null}

          {dashboard ? (
            <StaleRateBanner
              rateIsStale={dashboard.rate_is_stale}
              rateObservedDate={dashboard.rate_observed_date}
              unconvertedItems={dashboard.unconverted_items}
            />
          ) : null}

          {/* ZONE 3: Spacious Open Vertical Day-Rail */}
          <View style={{ gap: spacing.md }}>
            <SectionHeading
              kicker="UPCOMING"
              title="Next Deadlines"
              rightText={timeline.length > 0 ? `${timeline.length} total` : undefined}
            />

            {timeline.length === 0 ? (
              <Card>
                <EmptyState
                  icon="calendar-clear-outline"
                  title="All clear for now"
                  description="Tap the + button below to add a subscription, prepaid data promo, or SIM card."
                  actionLabel="Add First Plan"
                  onAction={() => navigation.navigate('SubscriptionForm')}
                />
              </Card>
            ) : (
              <View>
                {timeline.map((item, idx) => (
                  <TimelineRow
                    key={`${item.entity_type}:${item.entity_id}`}
                    item={item}
                    baseCurrencyCode={baseCurrency}
                    timezone={dashboard?.timezone ?? 'UTC'}
                    currencyMap={currencyMap}
                    hideAmounts={hideAmounts}
                    isFirst={idx === 0}
                    isLast={idx === timeline.length - 1}
                    onPress={() => handleTimelinePress(item)}
                  />
                ))}
              </View>
            )}
          </View>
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
    width: 240,
    height: 240,
    borderRadius: 120,
    top: -90,
    right: -70,
  },
  canopyOrbBottom: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    bottom: 12,
    left: -50,
  },
  canopyTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  greetingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  logoPill: {
    width: 42,
    height: 42,
    borderWidth: 1.5,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMark: {
    width: '100%',
    height: '100%',
  },
  canopyGreeting: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroBurnAmount: {
    fontWeight: '900',
    letterSpacing: -1.1,
    fontVariant: ['tabular-nums'],
  },
});
