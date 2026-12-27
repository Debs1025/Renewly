import type { ViewStyle } from 'react-native';

export type ThemePreference = 'system' | 'light' | 'dark';

export interface SemanticTone {
  background: string;
  border: string;
  text: string;
  icon: string;
}

export interface ThemeColors {
  brandDeepForest: string;
  brandEmerald: string;
  brandMint: string;

  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSubtle: string;
  surfaceTint: string;
  border: string;
  borderStrong: string;
  divider: string;
  railLine: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  primary: string;
  primaryPressed: string;
  primarySoft: string;
  primaryText: string;

  heroBackground: string;
  heroSurface: string;
  heroSurfaceStrong: string;
  heroOrb: string;
  heroText: string;
  heroTextMuted: string;
  heroAccent: string;

  simChipGold: string;
  simChipBorder: string;

  dockBackground: string;
  dockBorder: string;
  dockActiveBg: string;
  dockActiveText: string;
  dockInactiveText: string;

  tabBarBackground: string;
  tabBarBorder: string;
  tabActive: string;
  tabActivePill: string;
  tabInactive: string;

  inputBackground: string;
  inputBorder: string;
  inputPlaceholder: string;

  overlayBackdrop: string;
  shadowColor: string;

  status: {
    autoRenew: SemanticTone;
    manualExpiry: SemanticTone;
    trialQuarantine: SemanticTone;
    urgent: SemanticTone;
    primaryOtp: SemanticTone;
    warning: SemanticTone;
    neutral: SemanticTone;
    dangerSolid: string;
    dangerText: string;
  };
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  canopy: 34,
  pill: 999,
} as const;

export const fontSize = {
  xs: 12,
  sm: 13,
  md: 15,
  lg: 17,
  xl: 21,
  xxl: 26,
  hero: 38,
} as const;

export const cardShadow = (shadowColor: string, isDark: boolean): ViewStyle => ({
  shadowColor,
  shadowOpacity: isDark ? 0.34 : 0.07,
  shadowOffset: { width: 0, height: 6 },
  shadowRadius: isDark ? 14 : 18,
  elevation: isDark ? 4 : 3,
});

export const heroShadow = (shadowColor: string): ViewStyle => ({
  shadowColor,
  shadowOpacity: 0.24,
  shadowOffset: { width: 0, height: 12 },
  shadowRadius: 24,
  elevation: 8,
});

export const lightColors: ThemeColors = {
  brandDeepForest: '#064E3B',
  brandEmerald: '#10B981',
  brandMint: '#34D399',

  // Lush sage-mint canvas & soft emerald-tinted surfaces
  background: '#EBF6F0',
  surface: '#F9FEFB',
  surfaceElevated: '#FFFFFF',
  surfaceSubtle: '#DFF2E8',
  surfaceTint: '#D1F2E2',
  border: '#CBE5D7',
  borderStrong: '#A7D4BE',
  divider: '#D7EBE0',
  railLine: '#9FD4BA',

  textPrimary: '#06281E',
  textSecondary: '#2F594A',
  textMuted: '#5C8575',
  textInverse: '#FFFFFF',

  primary: '#059669',
  primaryPressed: '#047857',
  primarySoft: '#D1FAE5',
  primaryText: '#065F46',

  heroBackground: '#064E3B',
  heroSurface: 'rgba(52, 211, 153, 0.16)',
  heroSurfaceStrong: 'rgba(52, 211, 153, 0.26)',
  heroOrb: 'rgba(16, 185, 129, 0.24)',
  heroText: '#F0FDF7',
  heroTextMuted: '#A7F3D0',
  heroAccent: '#34D399',

  simChipGold: '#FEF3C7',
  simChipBorder: '#D97706',

  dockBackground: '#064E3B',
  dockBorder: '#0B664E',
  dockActiveBg: '#10B981',
  dockActiveText: '#FFFFFF',
  dockInactiveText: '#A7F3D0',

  tabBarBackground: '#F9FEFB',
  tabBarBorder: '#CBE5D7',
  tabActive: '#064E3B',
  tabActivePill: '#D1FAE5',
  tabInactive: '#5C8575',

  inputBackground: '#F4FBF7',
  inputBorder: '#B7DBC9',
  inputPlaceholder: '#7AA192',

  overlayBackdrop: 'rgba(6, 40, 30, 0.45)',
  shadowColor: '#064E3B',

  status: {
    autoRenew: {
      background: '#FFF4ED',
      border: '#FED7AA',
      text: '#C2410C',
      icon: '#EA580C',
    },
    manualExpiry: {
      background: '#D1FAE5',
      border: '#6EE7B7',
      text: '#065F46',
      icon: '#059669',
    },
    trialQuarantine: {
      background: '#EEF2FF',
      border: '#C7D2FE',
      text: '#4338CA',
      icon: '#6366F1',
    },
    urgent: {
      background: '#FFF1F2',
      border: '#FECDD3',
      text: '#BE123C',
      icon: '#E11D48',
    },
    primaryOtp: {
      background: '#D1FAE5',
      border: '#34D399',
      text: '#064E3B',
      icon: '#059669',
    },
    warning: {
      background: '#FFF7ED',
      border: '#FDBA74',
      text: '#C2410C',
      icon: '#EA580C',
    },
    neutral: {
      background: '#E3F2EA',
      border: '#C6E2D3',
      text: '#355E4E',
      icon: '#568070',
    },
    dangerSolid: '#E11D48',
    dangerText: '#FFFFFF',
  },
};

export const darkColors: ThemeColors = {
  brandDeepForest: '#064E3B',
  brandEmerald: '#10B981',
  brandMint: '#34D399',

  // Rich dark forest-emerald canvas & elevated pine surfaces
  background: '#071410',
  surface: '#0E211B',
  surfaceElevated: '#132B24',
  surfaceSubtle: '#142D25',
  surfaceTint: '#0D3328',
  border: '#1B3D32',
  borderStrong: '#275748',
  divider: '#17362C',
  railLine: '#235947',

  textPrimary: '#ECFDF5',
  textSecondary: '#A7D7C5',
  textMuted: '#6FA391',
  textInverse: '#041A13',

  primary: '#10B981',
  primaryPressed: '#059669',
  primarySoft: '#0D3529',
  primaryText: '#34D399',

  heroBackground: '#064E3B',
  heroSurface: 'rgba(52, 211, 153, 0.14)',
  heroSurfaceStrong: 'rgba(52, 211, 153, 0.24)',
  heroOrb: 'rgba(52, 211, 153, 0.22)',
  heroText: '#ECFDF5',
  heroTextMuted: '#A7F3D0',
  heroAccent: '#34D399',

  simChipGold: '#2D2310',
  simChipBorder: '#D97706',

  dockBackground: '#0E241E',
  dockBorder: '#1E4A3C',
  dockActiveBg: '#10B981',
  dockActiveText: '#041A13',
  dockInactiveText: '#7EB8A4',

  tabBarBackground: '#0D1F1A',
  tabBarBorder: '#1A3B30',
  tabActive: '#34D399',
  tabActivePill: '#0D3529',
  tabInactive: '#6FA391',

  inputBackground: '#10261F',
  inputBorder: '#214A3D',
  inputPlaceholder: '#5C8F7E',

  overlayBackdrop: 'rgba(0, 0, 0, 0.72)',
  shadowColor: '#000000',

  status: {
    autoRenew: {
      background: '#2E1B12',
      border: '#7C3A1B',
      text: '#FDBA74',
      icon: '#FB923C',
    },
    manualExpiry: {
      background: '#0B3327',
      border: '#10B981',
      text: '#6EE7B7',
      icon: '#34D399',
    },
    trialQuarantine: {
      background: '#1E1B3A',
      border: '#4338CA',
      text: '#C7D2FE',
      icon: '#A5B4FC',
    },
    urgent: {
      background: '#35141C',
      border: '#881337',
      text: '#FDA4AF',
      icon: '#FB7185',
    },
    primaryOtp: {
      background: '#0B3529',
      border: '#10B981',
      text: '#6EE7B7',
      icon: '#34D399',
    },
    warning: {
      background: '#2E1D10',
      border: '#9A3412',
      text: '#FDBA74',
      icon: '#FB923C',
    },
    neutral: {
      background: '#132C24',
      border: '#224A3D',
      text: '#A7D7C5',
      icon: '#6FA391',
    },
    dangerSolid: '#E11D48',
    dangerText: '#FFFFFF',
  },
};
