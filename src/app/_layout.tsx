import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AuthProvider, useAuth } from '@/lib/auth-context';
import { initI18n } from '@/lib/i18n';
import { ProductsProvider } from '@/lib/products-context';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';

function RootNavigator() {
  const { isAuthenticated, isLoading } = useAuth();
  const { t } = useTranslation();

  if (isLoading) {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ThemedText>{t('common.loading')}</ThemedText>
      </ThemedView>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="(app)" />
        <Stack.Screen name="movement" options={{ presentation: 'modal' }} />
        <Stack.Screen name="closing" options={{ presentation: 'modal' }} />
        <Stack.Screen name="my" options={{ presentation: 'modal' }} />
        <Stack.Screen name="accounting" options={{ presentation: 'modal' }} />
        <Stack.Screen name="closing-history" options={{ presentation: 'modal' }} />
        <Stack.Screen name="payroll" options={{ presentation: 'modal' }} />
        <Stack.Screen name="schedule" options={{ presentation: 'modal' }} />
      </Stack.Protected>

      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [isI18nReady, setIsI18nReady] = useState(false);

  useEffect(() => {
    initI18n().then(() => setIsI18nReady(true));
  }, []);

  if (!isI18nReady) {
    return (
      <ThemedView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ThemedText>Loading...</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <ProductsProvider>
          <RootNavigator />
        </ProductsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
