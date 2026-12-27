import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { attachQueryFocusManager, createAppQueryClient } from './src/api/queries';
import { AppNavigator } from './src/AppNavigator';
import { AuthProvider } from './src/auth/AuthContext';
import { useTheme } from './src/theme/useTheme';

function ThemedRoot() {
  const { isDark } = useTheme();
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
