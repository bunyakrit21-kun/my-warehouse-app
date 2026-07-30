import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NotificationsBell } from '@/components/notifications-bell';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';
import { roleLabelKey } from '@/lib/roles';
import { getUnclosedDays } from '@/lib/closings';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useProducts } from '@/lib/products-context';

type QuickAction = {
  key: string;
  label: string;
  color: string;
  icon: SymbolViewProps['name'] | null;
  emoji?: string;
  movementType?: 'MOVE_IN' | 'MOVE_OUT' | 'CASH_OUT';
  route?: string;
};

export default function DashboardScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { products, isLoading, isRefreshing, refetch } = useProducts();
  const { storeId, stores } = useCurrentStore();
  const [unclosedCount, setUnclosedCount] = useState(0);
  const storeName = user?.type === 'staff'
    ? user.storeName
    : (stores.find((s) => s.id === storeId)?.name ?? stores[0]?.name ?? '');

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    getUnclosedDays(storeId)
      .then((days) => { if (!cancelled) setUnclosedCount(days.length); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [storeId]);

  const criticalItems = products?.filter((p) => p.stock <= p.minStock) ?? [];
  const alertCount = unclosedCount + criticalItems.length;

  const PRIMARY_ACTIONS: QuickAction[] = [
    {
      key: 'in',
      label: t('dashboard.actionIn'),
      color: '#1B9C57',
      icon: { ios: 'arrow.down', android: 'download', web: 'download' },
      movementType: 'MOVE_IN',
    },
    {
      key: 'out',
      label: t('dashboard.actionOut'),
      color: '#D93025',
      icon: { ios: 'arrow.up', android: 'upload', web: 'upload' },
      movementType: 'MOVE_OUT',
    },
    {
      key: 'cash',
      label: t('dashboard.actionCash'),
      color: '#C9820A',
      icon: { ios: 'banknote', android: 'payments', web: 'payments' },
      movementType: 'CASH_OUT',
    },
  ];

  const STAFF_ACTIONS: QuickAction[] = [
    { key: 'handoff', label: t('dashboard.actionHandoff'), color: '#2563EB', icon: null, emoji: '🔄', route: '/closing?mode=handoff' },
    { key: 'close', label: t('dashboard.actionClose'), color: '#1B9C57', icon: null, emoji: '💰', route: '/closing?mode=dayclose' },
    { key: 'fresh', label: t('dashboard.actionFresh'), color: '#1B9C57', icon: null, emoji: '🥬', route: '/stock' },
    { key: 'schedule', label: t('dashboard.scheduleLabel'), color: '#2563EB', icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }, route: '/my' },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <Image
              source={require('@/assets/images/header-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <View style={styles.brandText}>
              <ThemedText type="smallBold">DiaM</ThemedText>
              {storeName ? (
                <ThemedText type="small" themeColor="textSecondary" numberOfLines={1} style={styles.brandStore}>
                  {storeName}
                </ThemedText>
              ) : null}
            </View>
          </View>

          <View style={styles.headerActions}>
            <NotificationsBell badgeCount={alertCount} />
            <Pressable
              style={[styles.iconButton, { backgroundColor: theme.backgroundElement }]}
              onPress={logout}>
              <SymbolView
                name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
                tintColor={theme.text}
                size={18}
              />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={refetch} />}>
          <View style={styles.greeting}>
            <View style={styles.greetingRow}>
              <ThemedText type="title" style={styles.title}>
                {t('dashboard.greeting', { name: user?.name })}
              </ThemedText>
              <View style={[styles.roleBadge, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" style={styles.roleBadgeLabel}>{t(roleLabelKey(user))}</ThemedText>
              </View>
            </View>
            <ThemedText type="small" themeColor="textSecondary">
              {user?.type === 'staff' ? t('dashboard.staffOf', { storeName: user.storeName }) : user?.email}
            </ThemedText>
          </View>

          {unclosedCount > 0 && (
            <View style={styles.unclosedBanner}>
              <ThemedText type="smallBold" style={styles.unclosedTitle}>⚠️ {t('dashboard.unclosedTitle')}</ThemedText>
              <ThemedText type="small" style={styles.unclosedBody}>{t('dashboard.unclosedBody', { count: unclosedCount })}</ThemedText>
            </View>
          )}

          {isLoading ? (
            <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
          ) : (
            <>
              {/* การ์ด 1: สินค้าทั้งหมดในสต็อก (พื้นน้ำเงินเข้ม) */}
              <Pressable style={styles.stockCard} onPress={() => router.push('/stock')}>
                <View style={styles.stockTopRow}>
                  <View style={styles.stockIconBox}>
                    <SymbolView
                      name={{ ios: 'shippingbox.fill', android: 'inventory_2', web: 'inventory_2' }}
                      tintColor="#FFFFFF"
                      size={24}
                    />
                  </View>
                  <View style={styles.stockNumbers}>
                    <ThemedText style={styles.stockTitle}>{t('dashboard.stockCardTitle')}</ThemedText>
                    <ThemedText style={styles.stockNumber}>
                      {products?.length ?? 0} <ThemedText style={styles.stockUnit}>{t('dashboard.items')}</ThemedText>
                    </ThemedText>
                  </View>
                  {criticalItems.length > 0 && (
                    <View style={styles.stockAlertCol}>
                      <View style={styles.criticalBadge}>
                        <ThemedText style={styles.criticalBadgeLabel}>
                          {t('dashboard.criticalBadge', { count: criticalItems.length })}
                        </ThemedText>
                      </View>
                      <View style={styles.warnTriangle}>
                        <SymbolView
                          name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
                          tintColor="#FFFFFF"
                          size={20}
                        />
                      </View>
                    </View>
                  )}
                </View>

                <View style={styles.stockDivider} />

                <ThemedText style={styles.stockAlertTitle}>{t('dashboard.lowStockAlertTitle')}</ThemedText>
                {criticalItems.length === 0 ? (
                  <ThemedText style={styles.stockAllNormal}>{t('dashboard.stockAllNormal')}</ThemedText>
                ) : (
                  <View style={styles.alertGrid}>
                    {criticalItems.slice(0, 6).map((item) => (
                      <View key={item.id} style={styles.alertPill}>
                        <SymbolView
                          name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
                          tintColor={item.stock === 0 ? '#FF6B6B' : '#F3A837'}
                          size={13}
                        />
                        <ThemedText style={styles.alertPillName} numberOfLines={1}>{item.name}</ThemedText>
                        <ThemedText style={[styles.alertPillQty, item.stock === 0 ? styles.qtyRed : styles.qtyAmber]}>
                          {item.stock}
                        </ThemedText>
                      </View>
                    ))}
                  </View>
                )}
              </Pressable>

              {/* การ์ด 2: รับเข้า/เบิกออก + สำหรับพนักงาน */}
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('dashboard.quickActionsTitle')}
                </ThemedText>
                <View style={styles.primaryRow}>
                  {PRIMARY_ACTIONS.map((action) => (
                    <Pressable
                      key={action.key}
                      style={styles.primaryTile}
                      onPress={() => router.push({ pathname: '/movement', params: { type: action.movementType } })}>
                      <View style={[styles.primaryIcon, { backgroundColor: `${action.color}1A` }]}>
                        <SymbolView name={action.icon!} tintColor={action.color} size={24} />
                      </View>
                      <ThemedText type="small" style={[styles.actionLabel, { color: action.color }]} numberOfLines={1}>
                        {action.label}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.sectionDivider} />

                <ThemedText type="small" themeColor="textSecondary">
                  {t('dashboard.forStaff')}
                </ThemedText>
                <View style={styles.actionsGrid}>
                  {STAFF_ACTIONS.map((action) => (
                    <Pressable
                      key={action.key}
                      style={styles.actionTile}
                      onPress={() => router.push(action.route as never)}>
                      <View style={[styles.actionIcon, { backgroundColor: `${action.color}1A` }]}>
                        {action.icon ? (
                          <SymbolView name={action.icon} tintColor={action.color} size={20} />
                        ) : (
                          <ThemedText style={styles.actionEmoji}>{action.emoji}</ThemedText>
                        )}
                      </View>
                      <ThemedText type="small" style={styles.actionLabel} numberOfLines={1}>
                        {action.label}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}


const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.five,
    gap: Spacing.three,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  logo: {
    width: 40,
    height: 40,
  },
  brandText: {
    justifyContent: 'center',
  },
  brandStore: {
    marginTop: -2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    backgroundColor: '#D93025',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeLabel: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 14,
  },
  stockCard: {
    backgroundColor: '#252A5C',
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  stockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  stockIconBox: {
    width: 48,
    height: 48,
    borderRadius: Spacing.three,
    backgroundColor: '#FFFFFF22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockNumbers: {
    flex: 1,
  },
  stockTitle: {
    color: '#C7CBE6',
    fontSize: 13,
  },
  stockNumber: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
  },
  stockUnit: {
    color: '#C7CBE6',
    fontSize: 14,
    fontWeight: '400',
  },
  stockAlertCol: {
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  warnTriangle: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    backgroundColor: '#D93025',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stockDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#FFFFFF26',
    marginVertical: Spacing.one,
  },
  stockAlertTitle: {
    color: '#F3A837',
    fontWeight: '700',
    fontSize: 13,
  },
  stockAllNormal: {
    color: '#C7CBE6',
    fontSize: 13,
  },
  alertGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  alertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    width: '47%',
    backgroundColor: '#FFFFFF14',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  alertPillName: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 12,
  },
  alertPillQty: {
    fontSize: 12,
    fontWeight: '800',
  },
  qtyRed: {
    color: '#FF6B6B',
  },
  qtyAmber: {
    color: '#F3A837',
  },
  primaryRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    marginTop: Spacing.one,
  },
  primaryTile: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.one,
  },
  primaryIcon: {
    width: 56,
    height: 56,
    borderRadius: Spacing.four,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#8E8E9333',
    marginVertical: Spacing.two,
  },
  greeting: {
    gap: Spacing.one,
    marginBottom: Spacing.two,
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  roleBadge: {
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  roleBadgeLabel: {
    fontWeight: '700',
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    flexShrink: 1,
  },
  loading: {
    marginTop: Spacing.five,
  },
  unclosedBanner: {
    backgroundColor: '#D930251A',
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: 2,
  },
  unclosedTitle: {
    color: '#D93025',
  },
  unclosedBody: {
    color: '#D93025',
  },
  card: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  criticalBadge: {
    backgroundColor: '#D930251A',
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.two,
    paddingVertical: 2,
  },
  criticalBadgeLabel: {
    color: '#D93025',
    fontWeight: '700',
  },
  cardNumber: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#8E8E9333',
    marginVertical: Spacing.one,
  },
  criticalList: {
    gap: Spacing.one,
  },
  criticalLabel: {
    color: '#D93025',
  },
  criticalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  criticalName: {
    flex: 1,
  },
  criticalText: {
    color: '#D93025',
  },
  warningText: {
    color: '#C9820A',
  },
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.three,
  },
  actionTile: {
    width: '28%',
    alignItems: 'center',
    gap: Spacing.one,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionEmoji: {
    fontSize: 20,
  },
  actionLabel: {
    textAlign: 'center',
  },
  statusNumberRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.one,
  },
  statusList: {
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusOk: {
    color: '#1B9C57',
  },
  scheduleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scheduleInfo: {
    gap: 2,
    flex: 1,
  },
  scheduleTitle: {
    fontSize: 17,
  },
  dateBox: {
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  dateMonth: {
    fontSize: 10,
    textTransform: 'uppercase',
  },
  dateDay: {
    fontSize: 18,
  },
});
