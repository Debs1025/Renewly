import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { UnconvertedItem } from '../types/api';

interface StaleRateBannerProps {
  rateIsStale: boolean;
  rateObservedDate: string | null;
  unconvertedItems: UnconvertedItem[];
}

export function StaleRateBanner({
  rateIsStale,
  rateObservedDate,
  unconvertedItems,
}: StaleRateBannerProps) {
  const { colors, radius, spacing, fontSize } = useTheme();

  if (!rateIsStale && unconvertedItems.length === 0) {
    return null;
  }

  return (
    <View style={{ gap: spacing.sm }}>
      {rateIsStale ? (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: colors.status.warning.background,
              borderColor: colors.status.warning.border,
              borderRadius: radius.md,
              padding: spacing.md,
            },
          ]}
        >
          <Ionicons name="time-outline" size={18} color={colors.status.warning.icon} />
          <View style={styles.textWrap}>
            <Text
              style={[
                styles.title,
                { color: colors.status.warning.text, fontSize: fontSize.xs },
              ]}
            >
              Exchange rates may be outdated
            </Text>
            <Text
              style={[
                styles.body,
                { color: colors.status.warning.text, fontSize: fontSize.xs },
              ]}
            >
              {rateObservedDate
                ? `Last observed on ${rateObservedDate}. Foreign-currency totals are approximate.`
                : 'No recent rate snapshot available. Foreign-currency totals may be incomplete.'}
            </Text>
          </View>
        </View>
      ) : null}

      {unconvertedItems.length > 0 ? (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: colors.status.neutral.background,
              borderColor: colors.status.neutral.border,
              borderRadius: radius.md,
              padding: spacing.md,
            },
          ]}
        >
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={colors.status.neutral.icon}
          />
          <View style={styles.textWrap}>
            <Text
              style={[
                styles.body,
                { color: colors.status.neutral.text, fontSize: fontSize.xs },
              ]}
            >
              {unconvertedItems.length === 1
                ? `${unconvertedItems[0]?.title ?? '1 item'} (${unconvertedItems[0]?.currency_code ?? ''}) has no exchange-rate path and is shown in its original currency.`
                : `${unconvertedItems.length} items have no exchange-rate path and are shown in their original currencies.`}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontWeight: '700',
  },
  body: {
    lineHeight: 17,
  },
});
