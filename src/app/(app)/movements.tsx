import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { formatMovement } from '@/lib/movements';
import type { Movement, RawMovement } from '@/types/inventory';

const MOVEMENT_ICON = {
  MOVE_IN: { ios: 'arrow.down.circle.fill', android: 'arrow_circle_down', web: 'arrow_circle_down' },
  MOVE_OUT: { ios: 'arrow.up.circle.fill', android: 'arrow_circle_up', web: 'arrow_circle_up' },
} as const;

export default function MovementsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId, isLoading: isStoreLoading } = useCurrentStore();
  const [movements, setMovements] = useState<Movement[] | null>(null);

  const MOVEMENT_LABEL = {
    MOVE_IN: t('movementsScreen.moveIn'),
    MOVE_OUT: t('movementsScreen.moveOut'),
  } as const;

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    api.get<RawMovement[]>(API_ROUTES.movements, { params: { storeId } }).then(({ data }) => {
      if (cancelled) return;
      setMovements(data.map(formatMovement));
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const isLoading = isStoreLoading || (storeId != null && movements === null);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedText type="title" style={styles.title}>
          {t('movementsScreen.title')}
        </ThemedText>

        {isLoading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <FlatList
            data={movements ?? []}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
                {t('movementsScreen.empty')}
              </ThemedText>
            }
            renderItem={({ item }) => (
              <View style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                <SymbolView
                  name={MOVEMENT_ICON[item.type]}
                  tintColor={item.type === 'MOVE_IN' ? '#1B9C57' : '#D93025'}
                  size={22}
                />
                <View style={styles.rowInfo}>
                  <ThemedText type="smallBold" numberOfLines={1}>
                    {item.itemName ?? '-'}
                  </ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {MOVEMENT_LABEL[item.type]} · {item.time} · {item.user ?? '-'}
                  </ThemedText>
                  {!!item.note && (
                    <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                      {item.note}
                    </ThemedText>
                  )}
                </View>
                <ThemedText type="smallBold">
                  {item.type === 'MOVE_IN' ? '+' : '-'}
                  {item.qty} {item.unit}
                </ThemedText>
              </View>
            )}
          />
        )}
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
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    paddingTop: Spacing.two,
  },
  loading: {
    marginTop: Spacing.five,
  },
  listContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.five,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
});
