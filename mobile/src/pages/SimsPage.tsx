import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  Alert,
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
  useProfileQuery,
  useSimCardsQuery,
  useSubscriptionsQuery,
  useUpdateSimCardMutation,
} from '../api/queries';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineRetryBanner,
} from '../components/ScreenState';
import { SimCardItem } from '../components/SimCardItem';
import { TopUtilityPill } from '../components/TopUtilityPill';
import { useTheme } from '../theme/useTheme';
import type { SimCard, Subscription } from '../types/api';
import { buildCurrencyMap } from '../utils/formatting';
import { useAppStore } from '../utils/store';

type RootNav = NativeStackNavigationProp<MainStackParamList>;

export function SimsPage() {
  const { colors, spacing, fontSize, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<RootNav>();

  const hideAmounts = useAppStore((state) => state.hideAmounts);

  const simCardsQuery = useSimCardsQuery();
  const subscriptionsQuery = useSubscriptionsQuery();
  const bootstrapQuery = useBootstrapQuery();
  const profileQuery = useProfileQuery();
  const updateSimMutation = useUpdateSimCardMutation();
  const [loggingSimId, setLoggingSimId] = useState<string | null>(null);

  const currencyMap = useMemo(
    () => buildCurrencyMap(bootstrapQuery.data?.currencies),
    [bootstrapQuery.data?.currencies],
  );

  const promosBySimId = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    for (const sub of subscriptionsQuery.data ?? []) {
      if (!sub.sim_card_id) {
        continue;
      }
      const list = map.get(sub.sim_card_id) ?? [];
      list.push(sub);
      map.set(sub.sim_card_id, list);
    }
    return map;
  }, [subscriptionsQuery.data]);

  const handleRefresh = () => {
    void simCardsQuery.refetch();
    void subscriptionsQuery.refetch();
    void bootstrapQuery.refetch();
  };

  const handleQuickLog = async (sim: SimCard, kind: 'load' | 'activity') => {
    const nowIso = new Date().toISOString();
    setLoggingSimId(sim.id);
    try {
      await updateSimMutation.mutateAsync({
        id: sim.id,
        body:
          kind === 'load'
            ? { last_regular_load_at: nowIso, last_paid_activity_at: nowIso }
            : { last_paid_activity_at: nowIso },
      });
    } catch (err) {
      Alert.alert('Update Failed', getReadableErrorMessage(err));
    } finally {
      setLoggingSimId(null);
    }
  };

  if (simCardsQuery.isLoading && !simCardsQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <LoadingState message="Loading SIM & Load Guard..." />
      </SafeAreaView>
    );
  }

  if (simCardsQuery.isError && !simCardsQuery.data) {
    return (
      <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
        <ErrorState
          title="Could not load SIM cards"
          message={getReadableErrorMessage(simCardsQuery.error)}
          onRetry={handleRefresh}
        />
      </SafeAreaView>
    );
  }

  const sims = simCardsQuery.data ?? [];
  const otpCount = sims.filter((sim) => sim.is_primary_otp).length;

  return (
    <View style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 124, flexGrow: 1 }}
        refreshControl={
          <RefreshControl
            refreshing={simCardsQuery.isRefetching}
            onRefresh={handleRefresh}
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

          <View style={styles.headerBar}>
            <View style={styles.headerText}>
              <Text
                style={{
                  color: colors.heroTextMuted,
                  fontSize: 10,
                  fontWeight: '800',
                  letterSpacing: 1,
                }}
              >
                SIM & LOAD GUARD
              </Text>
              <Text style={[styles.heading, { color: colors.heroText, fontSize: fontSize.xxl }]}>
                SIM Safety
              </Text>
              <Text style={{ color: colors.heroTextMuted, fontSize: fontSize.xs, marginTop: 3 }}>
                {sims.length} {sims.length === 1 ? 'SIM tracked' : 'SIMs tracked'} · {otpCount}{' '}
                Primary OTP shielded
              </Text>
            </View>
            <TopUtilityPill variant="canopy" />
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.lg, gap: spacing.md, marginTop: -28 }}>
          <Button
            label="Add SIM Card"
            icon="add-circle-outline"
            pill
            onPress={() => navigation.navigate('SimForm')}
          />

          {simCardsQuery.isError ? (
            <OfflineRetryBanner
              message={getReadableErrorMessage(simCardsQuery.error)}
              onRetry={handleRefresh}
            />
          ) : null}

          {sims.length === 0 ? (
            <Card>
              <EmptyState
                icon="hardware-chip-outline"
                title="Protect your prepaid SIMs"
                description="Add your primary OTP SIM or pocket Wi-Fi SIM to monitor promo expiry, regular load validity, and carrier deactivation cutoffs."
                actionLabel="Add SIM Card"
                onAction={() => navigation.navigate('SimForm')}
              />
            </Card>
          ) : (
            sims.map((item) => (
              <SimCardItem
                key={item.id}
                sim={item}
                linkedPromos={promosBySimId.get(item.id) ?? []}
                timezone={profileQuery.data?.timezone}
                currencyMap={currencyMap}
                hideAmounts={hideAmounts}
                isLogging={loggingSimId === item.id}
                onPress={() => navigation.navigate('SimDetail', { id: item.id })}
                onLogLoad={() => void handleQuickLog(item, 'load')}
                onLogActivity={() => void handleQuickLog(item, 'activity')}
              />
            ))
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
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
  },
  heading: {
    fontWeight: '900',
    letterSpacing: -0.4,
    marginTop: 2,
  },
});
