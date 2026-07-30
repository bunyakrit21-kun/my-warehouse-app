import { Tabs } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';
import { useTranslation } from 'react-i18next';

import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';
import { isManagerOrAdmin } from '@/lib/roles';

function TabIcon(name: SymbolViewProps['name']) {
  return function TabIconComponent({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={22} />;
  };
}

export default function AppLayout() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { user } = useAuth();
  const canSeeAccounting = isManagerOrAdmin(user);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.text,
        tabBarInactiveTintColor: theme.textSecondary,
        tabBarStyle: { backgroundColor: theme.background, borderTopColor: theme.backgroundElement },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: t('tabs.home'), tabBarIcon: TabIcon({ ios: 'house.fill', android: 'home', web: 'home' }) }}
      />
      <Tabs.Screen
        name="owner"
        options={{
          title: t('tabs.owner'),
          // เมนูเจ้าของ — เห็นเฉพาะเจ้าของ/ผู้จัดการ
          href: canSeeAccounting ? undefined : null,
          tabBarIcon: TabIcon({ ios: 'person.crop.circle.fill', android: 'account_circle', web: 'account_circle' }),
        }}
      />
      <Tabs.Screen
        name="accounting"
        options={{
          title: t('tabs.accounting'),
          // ซ่อนแท็บบัญชีจากพนักงาน (เห็นเฉพาะเจ้าของ/ผู้จัดการ)
          href: canSeeAccounting ? undefined : null,
          tabBarIcon: TabIcon({ ios: 'building.columns.fill', android: 'account_balance', web: 'account_balance' }),
        }}
      />
      <Tabs.Screen
        name="stock"
        options={{
          title: t('tabs.stock'),
          // ซ่อนแท็บคลังจากแถบล่าง (ยังเข้าได้จากการ์ดหน้าหลัก)
          href: null,
          tabBarIcon: TabIcon({ ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }),
        }}
      />
      <Tabs.Screen
        name="movements"
        options={{
          title: t('tabs.movements'),
          tabBarIcon: TabIcon({
            ios: 'clock.arrow.circlepath',
            android: 'history',
            web: 'history',
          }),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: TabIcon({ ios: 'gearshape.fill', android: 'settings', web: 'settings' }),
        }}
      />
    </Tabs>
  );
}
