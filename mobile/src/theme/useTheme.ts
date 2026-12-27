import { useColorScheme } from 'react-native';
import {
  darkColors,
  fontSize,
  lightColors,
  radius,
  spacing,
  type ThemeColors,
  type ThemePreference,
} from './tokens';
import { useAppStore } from '../utils/store';

export interface ActiveTheme {
  colors: ThemeColors;
  isDark: boolean;
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
  spacing: typeof spacing;
  radius: typeof radius;
  fontSize: typeof fontSize;
}

export function useTheme(): ActiveTheme {
  const systemScheme = useColorScheme();
  const preference = useAppStore((state) => state.themePreference);
  const setPreference = useAppStore((state) => state.setThemePreference);

  const isDark =
    preference === 'dark' || (preference === 'system' && systemScheme === 'dark');

  return {
    colors: isDark ? darkColors : lightColors,
    isDark,
    preference,
    setPreference,
    spacing,
    radius,
    fontSize,
  };
}
