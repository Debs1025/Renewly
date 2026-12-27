import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import type { BadgeTone } from './Badge';

interface CategoryAvatarProps {
  icon: keyof typeof Ionicons.glyphMap;
  tone: BadgeTone;
  size?: 'sm' | 'md' | 'lg';
}

export function CategoryAvatar({ icon, tone, size = 'md' }: CategoryAvatarProps) {
  const { colors, radius } = useTheme();
  const palette = colors.status[tone];

  const dimension = size === 'sm' ? 36 : size === 'lg' ? 48 : 42;
  const iconSize = size === 'sm' ? 18 : size === 'lg' ? 24 : 20;

  return (
    <View
      style={[
        styles.circle,
        {
          width: dimension,
          height: dimension,
          borderRadius: radius.md,
          backgroundColor: palette.background,
          borderColor: palette.border,
        },
      ]}
    >
      <Ionicons name={icon} size={iconSize} color={palette.icon} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
