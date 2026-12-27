import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../theme/useTheme';

export type BadgeTone =
  | 'autoRenew'
  | 'manualExpiry'
  | 'trialQuarantine'
  | 'urgent'
  | 'primaryOtp'
  | 'warning'
  | 'neutral';

interface BadgeProps {
  label: string;
  tone: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}

export function Badge({ label, tone, icon, style }: BadgeProps) {
  const { colors, radius, fontSize } = useTheme();
  const palette = colors.status[tone];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
          borderRadius: radius.pill,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={12} color={palette.icon} /> : null}
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          {
            color: palette.text,
            fontSize: fontSize.xs,
          },
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
  },
  text: {
    fontWeight: '600',
  },
});
