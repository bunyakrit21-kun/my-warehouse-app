import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { ACTIVITY_COLOR, ACTIVITY_ICON, activityWhen, fetchActivities, type Activity } from '@/lib/activity';

export function NotificationsBell({ badgeCount = 0 }: { badgeCount?: number }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId } = useCurrentStore();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Activity[] | null>(null);
  const [loading, setLoading] = useState(false);

  const openPanel = useCallback(async () => {
    setOpen(true);
    if (storeId == null || items !== null) return;
    setLoading(true);
    try {
      setItems(await fetchActivities(storeId, t));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [storeId, items, t]);

  const recent = (items ?? []).slice(0, 5);

  return (
    <>
      <Pressable style={[styles.iconButton, { backgroundColor: theme.backgroundElement }]} onPress={openPanel}>
        <SymbolView name={{ ios: 'bell.fill', android: 'notifications', web: 'notifications' }} tintColor={theme.text} size={18} />
        {badgeCount > 0 && (
          <View style={styles.badge}>
            <ThemedText style={styles.badgeLabel}>{badgeCount > 9 ? '9+' : badgeCount}</ThemedText>
          </View>
        )}
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {/* แตะพื้นหลังเพื่อปิด */}
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          {/* การ์ดลอย — กัน event ไม่ให้ทะลุไปปิด */}
          <Pressable style={[styles.panel, { backgroundColor: theme.background, borderColor: theme.backgroundElement }]} onPress={() => {}}>
            <View style={styles.panelHeader}>
              <ThemedText type="smallBold">{t('notif.title')}</ThemedText>
              <Pressable onPress={() => setOpen(false)} hitSlop={10}>
                <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.textSecondary} size={16} />
              </Pressable>
            </View>

            {loading ? (
              <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
            ) : recent.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('notif.empty')}</ThemedText>
            ) : (
              <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
                {recent.map((item) => (
                  <View key={item.key} style={styles.row}>
                    <View style={[styles.iconWrap, { backgroundColor: `${ACTIVITY_COLOR[item.kind]}1A` }]}>
                      <SymbolView name={ACTIVITY_ICON[item.kind]} tintColor={ACTIVITY_COLOR[item.kind]} size={16} />
                    </View>
                    <View style={styles.rowBody}>
                      <ThemedText type="small" style={styles.rowTitle} numberOfLines={1}>{item.title}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('notif.by', { user: item.user })} · {activityWhen(item.createdAt)}
                      </ThemedText>
                    </View>
                    <ThemedText type="small" style={{ color: ACTIVITY_COLOR[item.kind], fontWeight: '700' }}>{item.value}</ThemedText>
                  </View>
                ))}
              </ScrollView>
            )}

            <Pressable
              style={[styles.seeAll, { borderTopColor: theme.backgroundElement }]}
              onPress={() => { setOpen(false); router.push('/notifications' as never); }}>
              <ThemedText type="small" style={[styles.seeAllLabel, { color: theme.text }]}>{t('notif.seeAll')}</ThemedText>
              <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={theme.text} size={14} />
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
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
  badgeLabel: { color: '#FFFFFF', fontSize: 10, fontWeight: '800', lineHeight: 14 },
  backdrop: {
    flex: 1,
    backgroundColor: '#00000055',
    paddingTop: 100,
    paddingHorizontal: Spacing.four,
    alignItems: 'flex-end',
  },
  panel: {
    width: '92%',
    maxWidth: 380,
    borderRadius: Spacing.three,
    borderWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.one,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.two,
  },
  loading: { marginVertical: Spacing.four },
  empty: { textAlign: 'center', marginVertical: Spacing.four },
  scroll: { maxHeight: 320 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1, gap: 1 },
  rowTitle: { fontWeight: '600' },
  seeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: Spacing.one,
    paddingVertical: Spacing.three,
  },
  seeAllLabel: { fontWeight: '700' },
});
