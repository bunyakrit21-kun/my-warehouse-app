import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { ACTIVITY_COLOR, ACTIVITY_ICON, activityWhen, fetchActivities, type Activity, type ActivityKind } from '@/lib/activity';

const GROUP_ORDER: ActivityKind[] = ['MOVE_IN', 'MOVE_OUT', 'CASH_OUT'];

export default function NotificationsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId, isLoading: isStoreLoading } = useCurrentStore();
  const [items, setItems] = useState<Activity[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsed, setCollapsed] = useState<Partial<Record<ActivityKind, boolean>>>({});

  const GROUP_LABEL: Record<ActivityKind, string> = {
    MOVE_IN: t('notif.moveIn'),
    MOVE_OUT: t('notif.moveOut'),
    CASH_OUT: t('notif.cashOut'),
  };

  const load = useCallback(async (sid: number) => {
    setItems(await fetchActivities(sid, t));
  }, [t]);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    load(storeId).catch(() => { if (!cancelled) setItems([]); });
    return () => { cancelled = true; };
  }, [storeId, load]);

  async function onRefresh() {
    if (storeId == null) return;
    setRefreshing(true);
    await load(storeId).catch(() => {});
    setRefreshing(false);
  }

  const groups = useMemo(() => {
    const map: Record<ActivityKind, Activity[]> = { MOVE_IN: [], MOVE_OUT: [], CASH_OUT: [] };
    for (const it of items ?? []) map[it.kind].push(it);
    return GROUP_ORDER.map((kind) => ({ kind, list: map[kind] })).filter((g) => g.list.length > 0);
  }, [items]);

  const loading = isStoreLoading || (storeId != null && items === null);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
          </Pressable>
          <View style={styles.headerTitle}>
            <ThemedText type="smallBold">{t('notif.title')}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">{t('notif.subtitle')}</ThemedText>
          </View>
          <View style={{ width: 20 }} />
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : groups.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('notif.empty')}</ThemedText>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scroll}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
            {groups.map(({ kind, list }) => {
              const isCollapsed = collapsed[kind] ?? false;
              return (
                <View key={kind} style={[styles.group, { backgroundColor: theme.backgroundElement }]}>
                  {/* หัวข้อกลุ่ม — กดย่อ/ขยาย */}
                  <Pressable
                    style={styles.groupHeader}
                    onPress={() => setCollapsed((c) => ({ ...c, [kind]: !isCollapsed }))}>
                    <View style={[styles.iconWrap, { backgroundColor: `${ACTIVITY_COLOR[kind]}1A` }]}>
                      <SymbolView name={ACTIVITY_ICON[kind]} tintColor={ACTIVITY_COLOR[kind]} size={18} />
                    </View>
                    <ThemedText type="smallBold" style={styles.groupTitle}>{GROUP_LABEL[kind]}</ThemedText>
                    <View style={[styles.countPill, { backgroundColor: `${ACTIVITY_COLOR[kind]}1A` }]}>
                      <ThemedText type="small" style={{ color: ACTIVITY_COLOR[kind], fontWeight: '700' }}>{list.length}</ThemedText>
                    </View>
                    <SymbolView
                      name={isCollapsed
                        ? { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }
                        : { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' }}
                      tintColor={theme.textSecondary}
                      size={16}
                    />
                  </Pressable>

                  {!isCollapsed && list.map((item) => (
                    <View key={item.key} style={[styles.row, { borderTopColor: theme.background }]}>
                      <View style={styles.rowBody}>
                        <ThemedText type="small" style={styles.rowTitle} numberOfLines={1}>{item.title}</ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {t('notif.by', { user: item.user })} · {activityWhen(item.createdAt)}
                        </ThemedText>
                      </View>
                      <ThemedText type="smallBold" style={{ color: ACTIVITY_COLOR[item.kind] }}>{item.value}</ThemedText>
                    </View>
                  ))}
                </View>
              );
            })}
          </ScrollView>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  headerTitle: { alignItems: 'center' },
  loading: { marginTop: Spacing.five },
  empty: { textAlign: 'center', marginTop: Spacing.five },
  scroll: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.five, gap: Spacing.three },
  group: {
    borderRadius: Spacing.three,
    overflow: 'hidden',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
  },
  groupTitle: { flex: 1 },
  countPill: {
    minWidth: 24,
    alignItems: 'center',
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.two,
    paddingVertical: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontWeight: '600' },
});
