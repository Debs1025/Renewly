import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardShadow } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { CurrencyConfig, TimelineItem } from '../types/api';
import { formatCountdownLabel, formatMoneyOrMasked } from '../utils/formatting';
import { Badge, type BadgeTone } from './Badge';

interface TimelineRowProps {
  item: TimelineItem;
  baseCurrencyCode: string | null;
  timezone: string;
  currencyMap: ReadonlyMap<string, CurrencyConfig>;
  onPress: () => void;
  hideAmounts?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
}

function getDateStampParts(
  iso: string,
  timezone: string,
): { month: string; day: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return { month: 'DUE', day: '--' };
  }
  try {
    const month = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      timeZone: timezone,
    })
      .format(date)
      .toUpperCase();
    const day = new Intl.DateTimeFormat(undefined, {
      day: '2-digit',
      timeZone: timezone,
    }).format(date);
    return { month, day };
  } catch {
    return { month: 'DUE', day: String(date.getDate()).padStart(2, '0') };
  }
}

/**
 * Minimal, airy Vertical Day-Rail row: left calendar stamp, emerald/coral timeline spine,
 * and a clean ticket card showing only Title, concise mode cue, Amount, and Due pill.
 */
export function TimelineRow({
  item,
  baseCurrencyCode,
  timezone,
  currencyMap,
  onPress,
  hideAmounts = false,
  isFirst = false,
  isLast = false,
}: TimelineRowProps) {
  const { colors, isDark, spacing, fontSize, radius } = useTheme();

  const isTrial = item.entity_type === 'trial';
  const isSim = item.entity_type === 'sim_load' || item.entity_type === 'sim_deactivation';

  const countdownTone: BadgeTone =
    item.days_remaining < 0
      ? 'urgent'
      : item.days_remaining <= 3
        ? 'warning'
        : 'manualExpiry';

  const modeTone: BadgeTone = isTrial
    ? 'trialQuarantine'
    : item.is_primary_otp
      ? 'primaryOtp'
      : item.action_hint === 'cancel_to_stop_charge'
        ? 'autoRenew'
        : 'manualExpiry';

  const accentColor =
    item.days_remaining < 0
      ? colors.status.urgent.icon
      : colors.status[modeTone].icon;

  const shortModeLabel = isTrial
    ? 'Free trial · excluded'
    : isSim
      ? item.is_primary_otp
        ? 'Primary OTP SIM'
        : 'SIM safety clock'
      : item.action_hint === 'cancel_to_stop_charge'
        ? 'Auto-renew'
        : 'Prepaid top-up';

  const hasConverted = item.converted_amount !== null && baseCurrencyCode !== null;
  const primaryAmountText = hasConverted
    ? formatMoneyOrMasked(item.converted_amount, baseCurrencyCode, currencyMap, hideAmounts)
    : item.amount !== null
      ? formatMoneyOrMasked(item.amount, item.currency_code, currencyMap, hideAmounts)
      : null;

  const stamp = getDateStampParts(item.deadline_at, timezone);

  return (
    <View style={styles.railRow}>
      {/* Left Date Stamp */}
      <View style={styles.stampCol}>
        <Text
          style={{
            color: colors.textMuted,
            fontSize: 10,
            fontWeight: '800',
            letterSpacing: 0.7,
          }}
        >
          {stamp.month}
        </Text>
        <Text style={[styles.stampDay, { color: colors.textPrimary, fontSize: fontSize.lg }]}>
          {stamp.day}
        </Text>
      </View>

      {/* Center Vertical Spine + Glowing Mode Node */}
      <View style={styles.spineCol}>
        <View
          style={[
            styles.spineTop,
            { backgroundColor: isFirst ? 'transparent' : colors.railLine },
          ]}
        />
        <View
          style={[
            styles.nodeRing,
            { backgroundColor: colors.surface, borderColor: accentColor },
          ]}
        >
          <View style={[styles.nodeDot, { backgroundColor: accentColor }]} />
        </View>
        <View
          style={[
            styles.spineBottom,
            { backgroundColor: isLast ? 'transparent' : colors.railLine },
          ]}
        />
      </View>

      {/* Clean Spacious Ticket Card */}
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.railCard,
          cardShadow(colors.shadowColor, isDark),
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.lg,
            marginBottom: isLast ? 0 : spacing.md,
            opacity: pressed ? 0.92 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          },
        ]}
      >
        <View style={[styles.leftEdgeStripe, { backgroundColor: accentColor }]} />
        <View style={[styles.railCardInner, { paddingHorizontal: spacing.md + 2, paddingVertical: spacing.md + 2 }]}>
          <View style={styles.middleCol}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: colors.textPrimary, fontSize: fontSize.md }]}
            >
              {item.title}
            </Text>
            <View style={styles.subtitleRow}>
              {item.is_primary_otp ? (
                <Ionicons
                  name="shield-checkmark"
                  size={12}
                  color={colors.status.primaryOtp.icon}
                />
              ) : null}
              <Text
                numberOfLines={1}
                style={{
                  color: colors.textMuted,
                  fontSize: fontSize.xs,
                  fontWeight: '600',
                }}
              >
                {shortModeLabel}
              </Text>
            </View>
          </View>

          <View style={styles.rightCol}>
            {primaryAmountText ? (
              <Text style={[styles.amount, { color: colors.textPrimary, fontSize: fontSize.md }]}>
                {primaryAmountText}
              </Text>
            ) : null}
            <Badge tone={countdownTone} label={formatCountdownLabel(item.days_remaining)} />
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  railRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  stampCol: {
    width: 38,
    alignItems: 'center',
    paddingTop: 15,
  },
  stampDay: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: -1,
  },
  spineCol: {
    width: 22,
    alignItems: 'center',
  },
  spineTop: {
    width: 2,
    height: 19,
  },
  spineBottom: {
    width: 2,
    flex: 1,
  },
  nodeRing: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  railCard: {
    flex: 1,
    flexDirection: 'row',
    borderWidth: 1,
    overflow: 'hidden',
    marginLeft: 6,
  },
  leftEdgeStripe: {
    width: 4,
  },
  railCardInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  middleCol: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  title: {
    fontWeight: '700',
  },
  subtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: 5,
  },
  amount: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
