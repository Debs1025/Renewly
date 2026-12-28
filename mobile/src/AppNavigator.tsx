import { Ionicons } from '@expo/vector-icons';
import {
  type BottomTabBarProps,
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type NavigatorScreenParams,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as Notifications from 'expo-notifications';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getReadableErrorMessage } from './api/client';
import { useProfileQuery } from './api/queries';
import { useAuth } from './auth/AuthContext';
import { chunkedSecureStorage } from './auth/secureStorage';
import { SignInPage } from './auth/SignInPage';
import { SignUpPage } from './auth/SignUpPage';
import { ErrorState, LoadingState } from './components/ScreenState';
import { IntroSplashPage } from './pages/IntroSplashPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PaymentSourcesPage } from './pages/PaymentSourcesPage';
import { PlansPage } from './pages/PlansPage';
import { SettingsPage } from './pages/SettingsPage';
import { SimDetailPage } from './pages/SimDetailPage';
import { SimFormPage } from './pages/SimFormPage';
import { SimsPage } from './pages/SimsPage';
import { SubscriptionDetailPage } from './pages/SubscriptionDetailPage';
import { SubscriptionFormPage } from './pages/SubscriptionFormPage';
import { TimelinePage } from './pages/TimelinePage';
import { cardShadow, heroShadow } from './theme/tokens';
import { useTheme } from './theme/useTheme';
import type { DeadlineMode } from './types/api';
import { parseNotificationTarget } from './utils/notifications';
import { useAppStore } from './utils/store';

export type AuthStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
};

export type OnboardingStackParamList = {
  Onboarding: undefined;
};

export type MainTabParamList = {
  Timeline: undefined;
  Plans: undefined;
  Sims: undefined;
  Wallets: undefined;
};

export type MainStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  SubscriptionDetail: { id: string };
  SubscriptionForm:
    | { id?: string; prefillSimCardId?: string; prefillDeadlineMode?: DeadlineMode }
    | undefined;
  SimDetail: { id: string };
  SimForm: { id?: string } | undefined;
  PaymentSources: undefined;
  Settings: { initialTab?: 'profile' | 'settings' } | undefined;
};

export const navigationRef = createNavigationContainerRef<MainStackParamList>();

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const OnboardingStack = createNativeStackNavigator<OnboardingStackParamList>();
const MainStack = createNativeStackNavigator<MainStackParamList>();
const MainTabs = createBottomTabNavigator<MainTabParamList>();

const TAB_META: Record<
  keyof MainTabParamList,
  {
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  Timeline: { label: 'Radar', activeIcon: 'radio', inactiveIcon: 'radio-outline' },
  Plans: { label: 'Plans', activeIcon: 'layers', inactiveIcon: 'layers-outline' },
  Sims: { label: 'SIMs', activeIcon: 'hardware-chip', inactiveIcon: 'hardware-chip-outline' },
  Wallets: { label: 'Wallets', activeIcon: 'wallet', inactiveIcon: 'wallet-outline' },
};

/**
 * Floating frosted pill navbar holding 4 stacked icon+label tabs on the left,
 * paired with a detached circular emerald "+" quick-add button floating beside it.
 */
function FloatingPillTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors, isDark, radius } = useTheme();
  const insets = useSafeAreaInsets();

  const handleQuickAdd = () => {
    const parent = navigation.getParent();
    if (parent) {
      parent.navigate('SubscriptionForm');
    } else if (navigationRef.isReady()) {
      navigationRef.navigate('SubscriptionForm');
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.dockWrapper,
        { paddingBottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <View
        style={[
          styles.dockPill,
          cardShadow(colors.shadowColor, isDark),
          {
            backgroundColor: colors.tabBarBackground,
            borderColor: colors.tabBarBorder,
            borderRadius: radius.pill,
          },
        ]}
      >
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const routeKey = route.name as keyof MainTabParamList;
          const meta = TAB_META[routeKey];

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              onPress={onPress}
              style={[
                styles.dockItem,
                {
                  backgroundColor: isFocused ? colors.tabActivePill : 'transparent',
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Ionicons
                name={isFocused ? meta.activeIcon : meta.inactiveIcon}
                size={19}
                color={isFocused ? colors.tabActive : colors.tabInactive}
              />
              <Text
                numberOfLines={1}
                style={{
                  color: isFocused ? colors.tabActive : colors.tabInactive,
                  fontSize: 10,
                  fontWeight: isFocused ? '800' : '600',
                  marginTop: 2,
                }}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Detached circular "+" quick-add button beside the navbar pill */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Add new plan or promo"
        onPress={handleQuickAdd}
        style={({ pressed }) => [
          styles.detachedAddBtn,
          heroShadow(colors.shadowColor),
          {
            backgroundColor: colors.primary,
            borderColor: colors.heroAccent,
            borderRadius: radius.pill,
            opacity: pressed ? 0.9 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}
      >
        <Ionicons name="add" size={26} color={colors.textInverse} />
      </Pressable>
    </View>
  );
}

function MainTabNavigator() {
  return (
    <MainTabs.Navigator
      tabBar={(props) => <FloatingPillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <MainTabs.Screen name="Timeline" component={TimelinePage} options={{ title: 'Radar' }} />
      <MainTabs.Screen name="Plans" component={PlansPage} options={{ title: 'Plans' }} />
      <MainTabs.Screen name="Sims" component={SimsPage} options={{ title: 'SIMs' }} />
      <MainTabs.Screen name="Wallets" component={PaymentSourcesPage} options={{ title: 'Wallets' }} />
    </MainTabs.Navigator>
  );
}

const INTRO_SEEN_STORAGE_KEY = 'renewly.intro_splash_seen';

export function AppNavigator() {
  const { colors, isDark } = useTheme();
  const { session, isAuthReady } = useAuth();
  const profileQuery = useProfileQuery(Boolean(session));
  const [isIntroChecked, setIsIntroChecked] = useState(false);
  const [hasSeenIntro, setHasSeenIntro] = useState(false);

  const pendingTarget = useAppStore((state) => state.pendingNotificationTarget);
  const setPendingTarget = useAppStore((state) => state.setPendingNotificationTarget);

  useEffect(() => {
    let active = true;
    chunkedSecureStorage
      .getItem(INTRO_SEEN_STORAGE_KEY)
      .then((value) => {
        if (active) {
          setHasSeenIntro(value === '1');
          setIsIntroChecked(true);
        }
      })
      .catch(() => {
        if (active) {
          setIsIntroChecked(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const handleCompleteIntro = useCallback(() => {
    setHasSeenIntro(true);
    void chunkedSecureStorage.setItem(INTRO_SEEN_STORAGE_KEY, '1').catch(() => {});
  }, []);

  const isAuthenticated = Boolean(session);
  const isOnboarded = Boolean(profileQuery.data?.onboarding_completed_at);

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.status.urgent.icon,
      },
    };
  }, [colors, isDark]);

  // Listen for push notification taps both on cold-start and while running.
  useEffect(() => {
    if (Platform.OS === 'web') {
      return;
    }

    const captureResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) {
        return;
      }
      const data = response.notification.request.content.data as
        | Record<string, unknown>
        | undefined;
      const target = parseNotificationTarget(data);
      if (target) {
        setPendingTarget(target);
      }
    };

    void Notifications.getLastNotificationResponseAsync().then(captureResponse);

    const subscription = Notifications.addNotificationResponseReceivedListener(captureResponse);
    return () => {
      subscription.remove();
    };
  }, [setPendingTarget]);

  // Flush queued notification route only after auth, onboarding, and navigationRef.isReady() are satisfied.
  const flushPendingNavigation = useCallback(() => {
    if (!pendingTarget || !isAuthenticated || !isOnboarded || !navigationRef.isReady()) {
      return;
    }

    if (pendingTarget.targetScreen === 'SubscriptionDetail') {
      navigationRef.navigate('SubscriptionDetail', { id: pendingTarget.entityId });
    } else {
      navigationRef.navigate('SimDetail', { id: pendingTarget.entityId });
    }
    setPendingTarget(null);
  }, [pendingTarget, isAuthenticated, isOnboarded, setPendingTarget]);

  useEffect(() => {
    flushPendingNavigation();
  }, [flushPendingNavigation]);

  if (!isAuthReady || !isIntroChecked) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState message="Restoring secure session..." />
      </SafeAreaView>
    );
  }

  if (!isAuthenticated && !hasSeenIntro) {
    return <IntroSplashPage onComplete={handleCompleteIntro} />;
  }

  if (isAuthenticated && profileQuery.isLoading && !profileQuery.data) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState message="Loading your Renewly profile..." />
      </SafeAreaView>
    );
  }

  if (isAuthenticated && profileQuery.isError && !profileQuery.data) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ErrorState
          title="Unable to connect to Renewly"
          message={getReadableErrorMessage(profileQuery.error)}
          onRetry={() => void profileQuery.refetch()}
        />
      </SafeAreaView>
    );
  }

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme} onReady={flushPendingNavigation}>
      {!isAuthenticated ? (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="SignIn" component={SignInPage} />
          <AuthStack.Screen name="SignUp" component={SignUpPage} />
        </AuthStack.Navigator>
      ) : !isOnboarded ? (
        <OnboardingStack.Navigator screenOptions={{ headerShown: false }}>
          <OnboardingStack.Screen name="Onboarding" component={OnboardingPage} />
        </OnboardingStack.Navigator>
      ) : (
        <MainStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.background },
            headerTintColor: colors.textPrimary,
            headerTitleStyle: { fontWeight: '800' },
            headerShadowVisible: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <MainStack.Screen
            name="MainTabs"
            component={MainTabNavigator}
            options={{ headerShown: false }}
          />
          <MainStack.Screen
            name="SubscriptionDetail"
            component={SubscriptionDetailPage}
            options={{ title: 'Plan Details' }}
          />
          <MainStack.Screen
            name="SubscriptionForm"
            component={SubscriptionFormPage}
            options={{ title: 'New Plan / Promo' }}
          />
          <MainStack.Screen
            name="SimDetail"
            component={SimDetailPage}
            options={{ title: 'SIM Details' }}
          />
          <MainStack.Screen
            name="SimForm"
            component={SimFormPage}
            options={{ title: 'Add SIM Card' }}
          />
          <MainStack.Screen
            name="PaymentSources"
            component={PaymentSourcesPage}
            options={{ title: 'Wallets & Sources' }}
          />
          <MainStack.Screen
            name="Settings"
            component={SettingsPage}
            options={{ headerShown: false }}
          />
        </MainStack.Navigator>
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  dockWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  dockPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    padding: 5,
    gap: 2,
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  detachedAddBtn: {
    width: 56,
    height: 56,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
