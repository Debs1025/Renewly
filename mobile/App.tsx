import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { attachQueryFocusManager, createAppQueryClient } from './src/api/queries';
import { AppNavigator } from './src/AppNavigator';
import { AuthProvider } from './src/auth/AuthContext';
import { useTheme } from './src/theme/useTheme';

function ThemedRoot() {
  const { isDark, colors } = useTheme();

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.webBackdrop, { backgroundColor: colors.surfaceSubtle }]}>
        <View
          style={[
            styles.webPhoneFrame,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
            },
          ]}
        >
          <StatusBar style={isDark ? 'light' : 'dark'} />
          <AppNavigator />
        </View>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AppNavigator />
    </>
  );
}

export default function App() {
  const [queryClient] = useState(() => createAppQueryClient());

  useEffect(() => {
    attachQueryFocusManager();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemedRoot />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webBackdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webPhoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
});
