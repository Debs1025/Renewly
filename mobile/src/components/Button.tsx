import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/useTheme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
  pill?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  compact = false,
  pill = false,
  style,
}: ButtonProps) {
  const { colors, radius, spacing, fontSize } = useTheme();
  const isDisabled = disabled || loading;

  const getColors = () => {
    switch (variant) {
      case 'primary':
        return {
          bg: colors.primary,
          border: colors.primary,
          text: colors.textInverse,
        };
      case 'secondary':
        return {
          bg: colors.primarySoft,
          border: colors.primarySoft,
          text: colors.primaryText,
        };
      case 'outline':
        return {
          bg: colors.surface,
          border: colors.borderStrong,
          text: colors.textPrimary,
        };
      case 'danger':
        return {
          bg: colors.status.dangerSolid,
          border: colors.status.dangerSolid,
          text: colors.status.dangerText,
        };
      case 'ghost':
        return {
          bg: 'transparent',
          border: 'transparent',
          text: colors.primaryText,
        };
    }
  };

  const palette = getColors();

  return (
    <Pressable
      accessibilityRole="button"
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: pill ? radius.pill : radius.md,
          paddingVertical: compact ? spacing.sm + 1 : spacing.md + 3,
          paddingHorizontal: compact ? spacing.md + 2 : spacing.xl,
          opacity: isDisabled ? 0.52 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !isDisabled ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <>
          {icon ? (
            <Ionicons name={icon} size={compact ? 16 : 18} color={palette.text} />
          ) : null}
          <Text
            style={[
              styles.label,
              {
                color: palette.text,
                fontSize: compact ? fontSize.sm : fontSize.md,
              },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderWidth: 1,
  },
  label: {
    fontWeight: '700',
  },
});
