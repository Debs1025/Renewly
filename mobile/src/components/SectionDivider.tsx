import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/useTheme';

interface ReceiptTearDividerProps {
  notchColor?: string;
}

/**
 * Signature perforated receipt/ticket tear separator with semicircular side cutouts,
 * giving Renewly's money sections tactile bill-stub character without heavy borders.
 */
export function ReceiptTearDivider({ notchColor }: ReceiptTearDividerProps) {
  const { colors, spacing } = useTheme();
  const cutoutBg = notchColor ?? colors.background;

  return (
    <View style={[styles.tearWrap, { marginVertical: spacing.xs }]}>
      <View
        style={[
          styles.notch,
          styles.notchLeft,
          { backgroundColor: cutoutBg, borderColor: colors.border },
        ]}
      />
      <View style={[styles.dashedLine, { borderColor: colors.borderStrong }]} />
      <View
        style={[
          styles.notch,
          styles.notchRight,
          { backgroundColor: cutoutBg, borderColor: colors.border },
        ]}
      />
    </View>
  );
}

interface SectionHeadingProps {
  kicker: string;
  title: string;
  rightText?: string;
  accentColor?: string;
}

/**
 * Editorial section separator pairing a vertical emerald/coral bar accent,
 * uppercase kicker, and right-aligned pill counter.
 */
export function SectionHeading({
  kicker,
  title,
  rightText,
  accentColor,
}: SectionHeadingProps) {
  const { colors, fontSize, radius, spacing } = useTheme();
  const barColor = accentColor ?? colors.primary;

  return (
    <View style={styles.headingRow}>
      <View style={styles.headingLeft}>
        <View
          style={[
            styles.accentBar,
            { backgroundColor: barColor, borderRadius: radius.pill },
          ]}
        />
        <View>
          <Text
            style={{
              color: colors.textMuted,
              fontSize: 10,
              fontWeight: '800',
              letterSpacing: 1,
              textTransform: 'uppercase',
            }}
          >
            {kicker}
          </Text>
          <Text
            style={[
              styles.headingTitle,
              { color: colors.textPrimary, fontSize: fontSize.lg },
            ]}
          >
            {title}
          </Text>
        </View>
      </View>

      {rightText ? (
        <View
          style={[
            styles.countPill,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.md,
              paddingVertical: 5,
            },
          ]}
        >
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: fontSize.xs,
              fontWeight: '700',
              fontVariant: ['tabular-nums'],
            }}
          >
            {rightText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tearWrap: {
    height: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  dashedLine: {
    flex: 1,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    marginHorizontal: 14,
  },
  notch: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1,
    position: 'absolute',
  },
  notchLeft: {
    left: -10,
  },
  notchRight: {
    right: -10,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  accentBar: {
    width: 4,
    height: 30,
  },
  headingTitle: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  countPill: {
    borderWidth: 1,
  },
});
