import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardShadow } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { CurrencyConfig, DashboardSummary } from '../types/api';
import {
  computeDaysUntil,
  formatMoneyOrMasked,
  formatShortDate,
} from '../utils/formatting';
import { Badge } from './Badge';
import { ReceiptTearDivider } from './SectionDivider';

interface PaydayCardProps {
  forecast: NonNullable<DashboardSummary['payday_forecast']>;
  baseCurrencyCode: string | null;
  timezone: string;
  trialsEndingBeforePayday: number;
  currencyMap: ReadonlyMap<string, CurrencyConfig>;
  hideAmounts?: boolean;
}

/**
 * Calm, single-glance overlapping Payday Strip that keeps the dashboard clean by default
 * and reveals the Stop-Charge vs Keep-Alive breakdown on tap.
 */
export function PaydayCard({
  forecast,
  baseCurrencyCode,
  timezone,
  trialsEndingBeforePayday,
  currencyMap,
  hideAmounts = false,
}: PaydayCardProps) {
  const { colors, isDark, spacing, fontSize, radius } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const daysUntilPayday = computeDaysUntil(forecast.next_payday_at);
  const total = Math.max(0, forecast.combined_total);
  const autoShare = total > 0 ? Math.min(1, forecast.auto_renew_total / total) : 0;
  const prepaidShare = total > 0 ? Math.min(1, forecast.manual_expiry_total / total) : 0;

  return (
    <Pressable
      onPress={() => setExpanded((prev) => !prev)}
      style={[
        styles.stripCard,
        cardShadow(colors.shadowColor, isDark),
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.xl,
        },
      ]}
    >
      {/* Calm default view: 1 clear payday figure + sleek green/amber runway bar */}
      <View style={{ padding: spacing.lg }}>
        <View style={styles.topRow}>
          <View style={styles.leftText}>
            <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' }}>
              Due before {formatShortDate(forecast.next_payday_at, timezone)}
            </Text>
            <Text
              style={[
                styles.totalAmount,
                { color: colors.textPrimary, fontSize: fontSize.xxl, marginTop: 2 },
              ]}
            >
              {formatMoneyOrMasked(
                forecast.combined_total,
                baseCurrencyCode,
                currencyMap,
                hideAmounts,
              )}
            </Text>
          </View>

          <View style={styles.rightMeta}>
            {daysUntilPayday !== null ? (
              <Badge
                tone={daysUntilPayday <= 3 ? 'warning' : 'manualExpiry'}
                label={daysUntilPayday <= 0 ? 'Payday' : `${daysUntilPayday}d left`}
              />
            ) : null}
            <View style={styles.expandHint}>
              <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '600' }}>
                {expanded ? 'Hide split' : 'Details'}
              </Text>
              <Ionicons
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={14}
                color={colors.textMuted}
              />
            </View>
          </View>
        </View>

        <View
          style={[
            styles.barTrack,
            {
              backgroundColor: colors.surfaceSubtle,
              borderRadius: radius.pill,
              marginTop: spacing.md,
            },
          ]}
        >
          {total > 0 ? (
            <>
              {autoShare > 0 ? (
                <View
                  style={[
                    styles.barSegment,
                    { flex: autoShare, backgroundColor: colors.status.autoRenew.icon },
                  ]}
                />
              ) : null}
              {prepaidShare > 0 ? (
                <View
                  style={[
                    styles.barSegment,
                    { flex: prepaidShare, backgroundColor: colors.primary },
                  ]}
                />
              ) : null}
            </>
          ) : (
            <View style={[styles.barSegment, { flex: 1, backgroundColor: colors.border }]} />
          )}
        </View>
      </View>

      {/* Optional breakdown revealed only on tap to keep the dashboard calm */}
      {expanded ? (
        <>
          <ReceiptTearDivider />
          <View
            style={{
              paddingHorizontal: spacing.lg,
              paddingBottom: spacing.lg,
              paddingTop: spacing.xs,
              gap: spacing.sm,
            }}
          >
            <View style={styles.splitRow}>
              <View style={styles.splitCol}>
                <View style={styles.dotLabel}>
                  <View style={[styles.dot, { backgroundColor: colors.status.autoRenew.icon }]} />
                  <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' }}>
                    Auto-Renew
                  </Text>
                </View>
                <Text
                  style={[
                    styles.splitValue,
                    { color: colors.textPrimary, fontSize: fontSize.md, marginTop: 3 },
                  ]}
                >
                  {formatMoneyOrMasked(
                    forecast.auto_renew_total,
                    baseCurrencyCode,
                    currencyMap,
                    hideAmounts,
                  )}
                </Text>
              </View>

              <View style={[styles.verticalHairline, { backgroundColor: colors.divider }]} />

              <View style={[styles.splitCol, { paddingLeft: spacing.md }]}>
                <View style={styles.dotLabel}>
                  <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                  <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' }}>
                    Prepaid / Keep-Alive
                  </Text>
                </View>
                <Text
                  style={[
                    styles.splitValue,
                    { color: colors.textPrimary, fontSize: fontSize.md, marginTop: 3 },
                  ]}
                >
                  {formatMoneyOrMasked(
                    forecast.manual_expiry_total,
                    baseCurrencyCode,
                    currencyMap,
                    hideAmounts,
                  )}
                </Text>
              </View>
            </View>

            {trialsEndingBeforePayday > 0 ? (
              <Text style={{ color: colors.status.trialQuarantine.text, fontSize: fontSize.xs, fontWeight: '600' }}>
                + {trialsEndingBeforePayday} free{' '}
                {trialsEndingBeforePayday === 1 ? 'trial' : 'trials'} ending before payday (excluded from burn)
              </Text>
            ) : null}
          </View>
        </>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stripCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  leftText: {
    flex: 1,
  },
  rightMeta: {
    alignItems: 'flex-end',
    gap: 6,
  },
  expandHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  totalAmount: {
    fontWeight: '800',
    letterSpacing: -0.6,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 7,
    flexDirection: 'row',
    overflow: 'hidden',
    gap: 2,
  },
  barSegment: {
    height: '100%',
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  splitCol: {
    flex: 1,
  },
  verticalHairline: {
    width: 1,
    height: 30,
  },
  dotLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  splitValue: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
