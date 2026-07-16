import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';
import { isManagerOrAdmin, roleLabelKey } from '@/lib/roles';
import { getUnclosedDays } from '@/lib/closings';
import { useCurrentStore } from '@/hooks/use-current-store';
import { getDateLocale } from '@/lib/i18n';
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
  const { storeId } = useCurrentStore();
  const [unclosedCount, setUnclosedCount] = useState(0);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    getUnclosedDays(storeId)
      .then((days) => { if (!cancelled) setUnclosedCount(days.length); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [storeId]);

  const criticalItems = products?.filter((p) => p.stock <= p.minStock) ?? [];
  const normalCount = (products?.length ?? 0) - criticalItems.length;

  const today = new Date();
  const monthShort = new Intl.DateTimeFormat(getDateLocale(), { month: 'short' }).format(today);

  const QUICK_ACTIONS: QuickAction[] = [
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
    { key: 'handoff', label: t('dashboard.actionHandoff'), color: '#2563EB', icon: null, emoji: '🔄', route: '/closing?mode=handoff' },
    { key: 'close', label: t('dashboard.actionClose'), color: '#1B9C57', icon: null, emoji: '💰', route: '/closing?mode=dayclose' },
    { key: 'fresh', label: t('dashboard.actionFresh'), color: '#1B9C57', icon: null, emoji: '🥬' },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={[styles.logo, { backgroundColor: theme.text }]}>
              <ThemedText style={[styles.logoLabel, { color: theme.background }]}>D</ThemedText>
            </View>
            <ThemedText type="smallBold">DiaM</ThemedText>
          </View>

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
              {/* การ์ด 1: สินค้าทั้งหมดในสต็อก */}
              <Pressable
                style={[styles.card, { backgroundColor: theme.backgroundElement }]}
                onPress={() => router.push('/stock')}>
                <View style={styles.cardHeaderRow}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('dashboard.stockCardTitle')}
                  </ThemedText>
                  {criticalItems.length > 0 && (
                    <View style={styles.criticalBadge}>
                      <ThemedText type="small" style={styles.criticalBadgeLabel}>
                        {t('dashboard.criticalBadge', { count: criticalItems.length })}
                      </ThemedText>
                    </View>
                  )}
                </View>

                <View style={styles.cardHeaderRow}>
                  <ThemedText style={styles.cardNumber}>
                    {products?.length ?? 0} <ThemedText type="small">{t('dashboard.items')}</ThemedText>
                  </ThemedText>
                  <View style={[styles.iconBox, { backgroundColor: theme.background }]}>
                    <SymbolView
                      name={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
                      tintColor={theme.textSecondary}
                      size={18}
                    />
                  </View>
                </View>

                <View style={styles.divider} />

                <ThemedText type="smallBold" style={styles.criticalLabel}>
                  {t('dashboard.lowStockAlertTitle')}
                </ThemedText>
                {criticalItems.length === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('dashboard.stockAllNormal')}
                  </ThemedText>
                ) : (
                  <View style={styles.criticalList}>
                    {criticalItems.slice(0, 3).map((item) => (
                      <View
                        key={item.id}
                        style={[styles.criticalRow, { backgroundColor: theme.background }]}>
                        <ThemedText type="small" style={styles.criticalName} numberOfLines={1}>
                          {item.name}
                        </ThemedText>
                        <ThemedText
                          type="smallBold"
                          style={item.stock === 0 ? styles.criticalText : styles.warningText}>
                          {item.stock} {item.unit}
                        </ThemedText>
                      </View>
                    ))}
                  </View>
                )}
              </Pressable>

              {/* การ์ด 2: รับเข้า / เบิกออกสินค้า */}
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('dashboard.quickActionsTitle')}
                </ThemedText>
                <View style={styles.actionsGrid}>
                  {QUICK_ACTIONS.map((action) => {
                    const Wrapper = action.movementType || action.route ? Pressable : View;
                    return (
                      <Wrapper
                        key={action.key}
                        style={styles.actionTile}
                        onPress={
                          action.movementType
                            ? () => router.push({ pathname: '/movement', params: { type: action.movementType } })
                            : action.route
                              ? () => router.push(action.route as never)
                              : undefined
                        }>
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
                      </Wrapper>
                    );
                  })}
                </View>
              </View>

              {/* การ์ด 3: สถานะสินค้าในคลัง */}
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <View style={styles.cardHeaderRow}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('dashboard.stockStatusTitle')}
                  </ThemedText>
                  <View style={[styles.iconBox, { backgroundColor: theme.background }]}>
                    <SymbolView
                      name={{ ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' }}
                      tintColor={theme.textSecondary}
                      size={18}
                    />
                  </View>
                </View>

                <View style={styles.statusNumberRow}>
                  <ThemedText style={styles.cardNumber}>{normalCount}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    / {products?.length ?? 0} {t('dashboard.items')}
                  </ThemedText>
                </View>
                <ThemedText type="small" themeColor="textSecondary">
                  {t('dashboard.normalStockLabel')}
                </ThemedText>

                <View style={styles.statusList}>
                  <View style={styles.statusRow}>
                    <View style={styles.statusLegend}>
                      <View style={[styles.dot, { backgroundColor: '#1B9C57' }]} />
                      <ThemedText type="smallBold">{t('dashboard.statusNormal')}</ThemedText>
                    </View>
                    <ThemedText type="smallBold" style={styles.statusOk}>
                      {normalCount} {t('dashboard.items')}
                    </ThemedText>
                  </View>
                  <View style={styles.statusRow}>
                    <View style={styles.statusLegend}>
                      <View style={[styles.dot, { backgroundColor: '#D93025' }]} />
                      <ThemedText type="smallBold">{t('dashboard.statusCritical')}</ThemedText>
                    </View>
                    <ThemedText type="smallBold" style={styles.criticalText}>
                      {criticalItems.length} {t('dashboard.items')}
                    </ThemedText>
                  </View>
                </View>
              </View>

              {/* การ์ด 4: ของฉัน (ตารางงาน + เงินเดือน/ทิป) */}
              <Pressable
                style={[styles.card, styles.scheduleCard, { backgroundColor: theme.backgroundElement }]}
                onPress={() => router.push('/my' as never)}>
                <View style={styles.scheduleInfo}>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('my.title')}
                  </ThemedText>
                  <ThemedText type="smallBold" style={styles.scheduleTitle}>
                    {t('my.tabSchedule')} · {t('my.tabPay')}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('dashboard.scheduleSubtitle')}
                  </ThemedText>
                </View>
                <View style={[styles.dateBox, { backgroundColor: theme.background }]}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.dateMonth}>
                    {monthShort}
                  </ThemedText>
                  <ThemedText type="smallBold" style={styles.dateDay}>
                    {today.getDate()}
                  </ThemedText>
                </View>
              </Pressable>

              {isManagerOrAdmin(user) && (
                <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="small" themeColor="textSecondary">{t('owner.sectionTitle')}</ThemedText>
                  <OwnerRow theme={theme} emoji="📒" title={t('owner.accounting')} sub={t('owner.accountingSub')} onPress={() => router.push('/accounting' as never)} />
                  <OwnerRow theme={theme} emoji="📅" title={t('owner.closingHistory')} sub={t('owner.closingHistorySub')} onPress={() => router.push('/closing-history' as never)} />
                  <OwnerRow theme={theme} emoji="💵" title={t('owner.payroll')} sub={t('owner.payrollSub')} onPress={() => router.push('/payroll' as never)} />
                  <OwnerRow theme={theme} emoji="🗓️" title={t('sched.title')} sub={t('sched.assignStaff')} onPress={() => router.push('/schedule' as never)} />
                </View>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}


function OwnerRow({ theme, emoji, title, sub, onPress }: { theme: { text: string; textSecondary: string; background: string }; emoji: string; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={ownerRowStyles.row}>
      <ThemedText style={ownerRowStyles.emoji}>{emoji}</ThemedText>
      <View style={ownerRowStyles.info}>
        <ThemedText type="smallBold">{title}</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">{sub}</ThemedText>
      </View>
      <ThemedText type="small" themeColor="textSecondary">›</ThemedText>
    </Pressable>
  );
}

const ownerRowStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  emoji: { fontSize: 22 },
  info: { flex: 1, gap: 2 },
});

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
    width: 32,
    height: 32,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoLabel: {
    fontSize: 14,
    fontWeight: '800',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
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
