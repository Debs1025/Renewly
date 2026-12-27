import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardShadow } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { CurrencyConfig, SimCard, Subscription } from '../types/api';
import {
  computeDaysUntil,
  formatCountdownLabel,
  formatMoneyOrMasked,
  formatShortDate,
} from '../utils/formatting';
import { Badge } from './Badge';
import { Button } from './Button';
import { ReceiptTearDivider } from './SectionDivider';

interface SimCardItemProps {
  sim: SimCard;
  linkedPromos: Subscription[];
  timezone?: string;
  currencyMap: ReadonlyMap<string, CurrencyConfig>;
  onPress: () => void;
  onLogLoad: () => void;
  onLogActivity: () => void;
  isLogging?: boolean;
  hideAmounts?: boolean;
}

/**
 * Physical telecom SIM-inspired card with miniature gold contact-pad chip motif,
 * perforated receipt divider, and 3 vertical fuel-gauge columns for the 3 independent clocks.
 */
export function SimCardItem({
  sim,
  linkedPromos,
  timezone,
  currencyMap,
  onPress,
  onLogLoad,
  onLogActivity,
  isLogging = false,
  hideAmounts = false,
}: SimCardItemProps) {
  const { colors, isDark, spacing, fontSize, radius } = useTheme();

  const activePromos = linkedPromos.filter(
    (item) => item.status === 'active' || item.status === 'trial',
  );
  const nearestPromo = [...activePromos].sort(
    (a, b) => Date.parse(a.next_due_at) - Date.parse(b.next_due_at),
  )[0];

  const promoDays = nearestPromo ? computeDaysUntil(nearestPromo.next_due_at) : null;
  const loadDays = computeDaysUntil(sim.load_expires_at);
  const deactivationDays = computeDaysUntil(sim.sim_deactivation_at);

  const renderFuelColumn = (
    title: string,
    days: number | null,
    maxDays: number,
    caption: string,
  ) => {
    const fillRatio =
      days === null ? 0.1 : Math.max(0.14, Math.min(1, days / Math.max(1, maxDays)));
    const gaugeColor =
      days === null
        ? colors.borderStrong
        : days < 0
          ? colors.status.urgent.icon
          : days <= 3
            ? colors.status.warning.icon
            : colors.primary;
    const tubeBg =
      days !== null && days <= 3
        ? colors.status.autoRenew.background
        : colors.status.manualExpiry.background;
    const statusTextColor =
      days === null
        ? colors.textMuted
        : days < 0
          ? colors.status.urgent.text
          : days <= 3
            ? colors.status.warning.text
            : colors.status.manualExpiry.text;

    return (
      <View style={styles.fuelCol}>
        <View style={[styles.fuelCap, { backgroundColor: gaugeColor }]} />
        <View
          style={[
            styles.fuelTube,
            {
              backgroundColor: tubeBg,
              borderColor: gaugeColor,
              borderRadius: radius.md,
            },
          ]}
        >
          <View
            style={[
              styles.fuelLevel,
              {
                height: `${Math.round(fillRatio * 100)}%`,
                backgroundColor: gaugeColor,
                borderRadius: radius.sm,
              },
            ]}
          />
        </View>
        <Text
          numberOfLines={1}
          style={{
            color: colors.textSecondary,
            fontSize: 10,
            fontWeight: '800',
            marginTop: spacing.sm,
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: statusTextColor,
            fontSize: fontSize.xs,
            fontWeight: '800',
            fontVariant: ['tabular-nums'],
            marginTop: 2,
            textAlign: 'center',
          }}
        >
          {days !== null ? formatCountdownLabel(days) : 'Unset'}
        </Text>
        <Text
          numberOfLines={1}
          style={{
            color: colors.textMuted,
            fontSize: 10,
            marginTop: 1,
            textAlign: 'center',
          }}
        >
          {caption}
        </Text>
      </View>
    );
  };

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.simShell,
        cardShadow(colors.shadowColor, isDark),
        {
          backgroundColor: colors.surface,
          borderColor: sim.is_primary_otp ? colors.status.primaryOtp.border : colors.border,
          borderRadius: radius.xl,
          opacity: pressed ? 0.94 : 1,
        },
      ]}
    >
      {/* Top Telecom Header with miniature SIM Contact-Pad Motif */}
      <View style={{ padding: spacing.lg, paddingBottom: spacing.sm }}>
        <View style={styles.topHeaderRow}>
          {/* Pure RN View SIM Contact Chip Motif */}
          <View
            style={[
              styles.chipPad,
              {
                backgroundColor: colors.simChipGold,
                borderColor: colors.simChipBorder,
              },
            ]}
          >
            <View style={[styles.chipLineV, { backgroundColor: colors.simChipBorder }]} />
            <View style={[styles.chipLineH, { backgroundColor: colors.simChipBorder }]} />
            <View
              style={[
                styles.chipCenter,
                {
                  backgroundColor: colors.simChipGold,
                  borderColor: colors.simChipBorder,
                },
              ]}
            />
          </View>

          <View style={styles.headerText}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: colors.textPrimary, fontSize: fontSize.lg }]}
            >
              {sim.label}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, marginTop: 2 }}>
              {sim.carrier_rule.display_name} · {sim.masked_number}
            </Text>
          </View>

          {sim.is_primary_otp ? (
            <Badge tone="primaryOtp" icon="shield-checkmark-outline" label="OTP" />
          ) : null}
        </View>

        {sim.regular_load_balance !== null ? (
          <View style={[styles.balanceRow, { marginTop: spacing.md }]}>
            <Text style={{ color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700' }}>
              REGULAR LOAD BALANCE
            </Text>
            <Text
              style={[styles.balanceValue, { color: colors.textPrimary, fontSize: fontSize.lg }]}
            >
              {formatMoneyOrMasked(
                sim.regular_load_balance,
                sim.currency_code,
                currencyMap,
                hideAmounts,
              )}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Perforated Seam dividing SIM Identity from the 3 Clocks */}
      <ReceiptTearDivider />

      {/* 3-Column Side-by-Side Vertical Fuel-Gauge Deck */}
      <View style={{ padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg }}>
        <View style={[styles.threeColRow, { gap: spacing.md }]}>
          {renderFuelColumn(
            `PROMOS (${activePromos.length})`,
            promoDays,
            30,
            nearestPromo ? nearestPromo.title : 'None linked',
          )}
          {renderFuelColumn(
            'LOAD CLOCK',
            loadDays,
            sim.carrier_rule.regular_load_validity_days,
            formatShortDate(sim.load_expires_at, timezone),
          )}
          {renderFuelColumn(
            'SIM CUTOFF',
            deactivationDays,
            sim.carrier_rule.sim_inactivity_days,
            formatShortDate(sim.sim_deactivation_at, timezone),
          )}
        </View>

        <View style={[styles.actionsRow, { gap: spacing.sm }]}>
          <Button
            label="Log Load"
            icon="flash-outline"
            variant="secondary"
            compact
            pill
            disabled={isLogging}
            onPress={onLogLoad}
            style={styles.flex}
          />
          <Button
            label="Log Activity"
            icon="checkmark-circle-outline"
            variant="outline"
            compact
            pill
            disabled={isLogging}
            onPress={onLogActivity}
            style={styles.flex}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  simShell: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  topHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chipPad: {
    width: 38,
    height: 30,
    borderRadius: 7,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  chipLineV: {
    position: 'absolute',
    width: 1,
    height: '100%',
  },
  chipLineH: {
    position: 'absolute',
    height: 1,
    width: '100%',
  },
  chipCenter: {
    width: 14,
    height: 12,
    borderRadius: 3,
    borderWidth: 1,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontWeight: '800',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  balanceValue: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  threeColRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  flex: {
    flex: 1,
  },
  fuelCol: {
    flex: 1,
    alignItems: 'center',
  },
  fuelCap: {
    width: 18,
    height: 4,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    marginBottom: 2,
    opacity: 0.75,
  },
  fuelTube: {
    width: 44,
    height: 92,
    borderWidth: 2,
    padding: 3,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  fuelLevel: {
    width: '100%',
  },
  actionsRow: {
    flexDirection: 'row',
  },
});
