import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { MainStackParamList } from '../AppNavigator';
import { useTheme } from '../theme/useTheme';
import { useAppStore } from '../utils/store';

interface TopUtilityPillProps {
  variant?: 'canopy' | 'surface';
}

/**
 * Compact top-right utility pill housing Privacy Eye, Profile, and Settings actions,
 * keeping Profile & Settings 1 tap away from every primary tab without crowding the bottom navbar.
 */
export function TopUtilityPill({ variant = 'surface' }: TopUtilityPillProps) {
  const { colors, radius } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const toggleHideAmounts = useAppStore((state) => state.toggleHideAmounts);

  const isCanopy = variant === 'canopy';
  const containerBg = isCanopy ? colors.heroSurface : colors.surface;
  const containerBorder = isCanopy ? colors.heroSurfaceStrong : colors.border;
  const iconColor = isCanopy ? colors.heroText : colors.primaryText;
  const dividerColor = isCanopy ? colors.heroSurfaceStrong : colors.divider;

  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: containerBg,
          borderColor: containerBorder,
          borderRadius: radius.pill,
        },
      ]}
    >
      <Pressable
        accessibilityLabel={hideAmounts ? 'Show amounts' : 'Hide amounts'}
        onPress={toggleHideAmounts}
        hitSlop={6}
        style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Ionicons
          name={hideAmounts ? 'eye-off-outline' : 'eye-outline'}
          size={18}
          color={iconColor}
        />
      </Pressable>

      <View style={[styles.divider, { backgroundColor: dividerColor }]} />

      <Pressable
        accessibilityLabel="Open Profile"
        onPress={() => navigation.navigate('Settings', { initialTab: 'profile' })}
        hitSlop={6}
        style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Ionicons name="person-outline" size={18} color={iconColor} />
      </Pressable>

      <View style={[styles.divider, { backgroundColor: dividerColor }]} />

      <Pressable
        accessibilityLabel="Open Settings"
        onPress={() => navigation.navigate('Settings', { initialTab: 'settings' })}
        hitSlop={6}
        style={({ pressed }) => [styles.iconBtn, { opacity: pressed ? 0.65 : 1 }]}
      >
        <Ionicons name="settings-outline" size={18} color={iconColor} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 6,
    height: 38,
  },
  iconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    width: 1,
    height: 16,
  },
});
