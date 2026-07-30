import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinConfirmModal } from '@/components/pin-confirm-modal';
import { ProductFormModal } from '@/components/product-form-modal';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth-context';
import { isManagerOrAdmin } from '@/lib/roles';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { useProducts } from '@/lib/products-context';
import type { Product } from '@/types/inventory';

type FilterMode = 'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK' | (string & {});

type FormModalState = 'create' | Product | null;
type PinConfirmState = { mode: 'EDIT' | 'DELETE'; product: Product } | null;

function Tile({
  label,
  value,
  active,
  accentColor,
  backgroundColor,
  borderColor,
  onPress,
}: {
  label: string;
  value: number;
  active: boolean;
  accentColor?: string;
  backgroundColor: string;
  borderColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.tile,
        { backgroundColor, borderColor: active ? borderColor : 'transparent' },
        accentColor ? { borderLeftColor: accentColor, borderLeftWidth: 3 } : null,
      ]}>
      <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
        {label}
      </ThemedText>
      <ThemedText style={[styles.tileValue, accentColor ? { color: accentColor } : null]}>{value}</ThemedText>
    </Pressable>
  );
}

export default function StockScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId, isLoading: isStoreLoading } = useCurrentStore();
  const { products, isLoading: isProductsLoading, refetch } = useProducts();
  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('ALL');
  const [formModal, setFormModal] = useState<FormModalState>(null);
  const [pinConfirm, setPinConfirm] = useState<PinConfirmState>(null);
  const [listH, setListH] = useState(0);
  const [contentH, setContentH] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  // ยังมีรายการด้านล่างให้เลื่อนดูอีก
  const moreBelow = contentH - (offsetY + listH) > 24;

  async function handleDelete(product: Product) {
    try {
      await api.delete(API_ROUTES.productById(product.id));
      await refetch();
    } catch {
      Alert.alert(t('stock.deleteFailTitle'), t('common.genericErrorMessage'));
    }
  }

  const zones = useMemo(
    () => Array.from(new Set((products ?? []).map((p) => p.zone).filter(Boolean))),
    [products],
  );
  const categories = useMemo(
    () => Array.from(new Set((products ?? []).map((p) => p.category).filter(Boolean))),
    [products],
  );
  const outOfStockCount = products?.filter((p) => p.stock === 0).length ?? 0;
  const lowStockCount = products?.filter((p) => p.stock > 0 && p.stock <= p.minStock).length ?? 0;

  const filtered = useMemo(() => {
    if (!products) return [];
    let list = products;
    if (filterMode === 'LOW_STOCK') list = list.filter((p) => p.stock > 0 && p.stock <= p.minStock);
    else if (filterMode === 'OUT_OF_STOCK') list = list.filter((p) => p.stock === 0);
    else if (filterMode !== 'ALL') list = list.filter((p) => p.zone === filterMode);

    const q = query.trim().toLowerCase();
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q));
    return list;
  }, [products, filterMode, query]);

  const { user } = useAuth();
  const canManage = isManagerOrAdmin(user);
  const isLoading = isStoreLoading || isProductsLoading;

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.headerRow}>
          <ThemedText type="title" style={styles.title}>
            {t('stock.title')}
          </ThemedText>
          {canManage && (
            <Pressable
              style={[styles.addButton, { backgroundColor: theme.text }]}
              onPress={() => setFormModal('create')}>
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={theme.background} size={16} />
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                {t('stock.addProduct')}
              </ThemedText>
            </Pressable>
          )}
        </View>

        {isLoading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator
              style={styles.tilesScroll}
              contentContainerStyle={styles.tilesRow}>
              <Tile
                label={t('stock.allItems')}
                value={products?.length ?? 0}
                active={filterMode === 'ALL'}
                backgroundColor={theme.backgroundElement}
                borderColor={theme.text}
                onPress={() => setFilterMode('ALL')}
              />
              {zones.map((zone) => (
                <Tile
                  key={zone}
                  label={zone}
                  value={products?.filter((p) => p.zone === zone).length ?? 0}
                  active={filterMode === zone}
                  backgroundColor={theme.backgroundElement}
                  borderColor={theme.text}
                  onPress={() => setFilterMode((current) => (current === zone ? 'ALL' : zone))}
                />
              ))}
              <Tile
                label={t('stock.lowStock')}
                value={lowStockCount}
                active={filterMode === 'LOW_STOCK'}
                accentColor="#C9820A"
                backgroundColor={theme.backgroundElement}
                borderColor={theme.text}
                onPress={() => setFilterMode((current) => (current === 'LOW_STOCK' ? 'ALL' : 'LOW_STOCK'))}
              />
              <Tile
                label={t('stock.outOfStock')}
                value={outOfStockCount}
                active={filterMode === 'OUT_OF_STOCK'}
                accentColor="#D93025"
                backgroundColor={theme.backgroundElement}
                borderColor={theme.text}
                onPress={() => setFilterMode((current) => (current === 'OUT_OF_STOCK' ? 'ALL' : 'OUT_OF_STOCK'))}
              />
            </ScrollView>

            <View style={[styles.searchRow, { backgroundColor: theme.backgroundElement }]}>
              <SymbolView
                name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
                tintColor={theme.textSecondary}
                size={18}
              />
              <TextInput
                placeholder={t('stock.searchPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                value={query}
                onChangeText={setQuery}
                style={[styles.searchInput, { color: theme.text }]}
              />
            </View>

            <View style={styles.listWrap}>
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator
              scrollEventThrottle={16}
              onLayout={(e) => setListH(e.nativeEvent.layout.height)}
              onContentSizeChange={(_w, h) => setContentH(h)}
              onScroll={(e) => setOffsetY(e.nativeEvent.contentOffset.y)}
              ListEmptyComponent={
                <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
                  {t('stock.noProductsFound')}
                </ThemedText>
              }
              renderItem={({ item }) => {
                const isCritical = item.stock <= item.minStock;
                return (
                  <View style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                    <View style={styles.rowTop}>
                      {item.image ? (
                        <Image source={{ uri: item.image }} style={styles.thumb} resizeMode="cover" />
                      ) : (
                        <View style={[styles.thumb, styles.thumbFallback, { backgroundColor: theme.background }]}>
                          <SymbolView
                            name={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
                            tintColor={theme.textSecondary}
                            size={20}
                          />
                        </View>
                      )}

                      <View style={styles.rowInfo}>
                        <ThemedText type="small" themeColor="textSecondary">
                          {item.id}
                        </ThemedText>
                        <ThemedText type="smallBold" numberOfLines={1}>
                          {item.name}
                        </ThemedText>
                        <ThemedText type="small" themeColor="textSecondary">
                          {item.category} · {item.zone}
                        </ThemedText>
                      </View>

                      <View style={styles.stepper}>
                        <Pressable
                          disabled={item.stock <= 0}
                          onPress={() =>
                            router.push({ pathname: '/movement', params: { productId: item.id, type: 'MOVE_OUT' } })
                          }
                          style={[
                            styles.stepperButton,
                            { borderColor: theme.backgroundElement },
                            item.stock <= 0 && styles.stepperButtonDisabled,
                          ]}>
                          <ThemedText type="smallBold">−</ThemedText>
                        </Pressable>
                        <View style={styles.stepperValue}>
                          <ThemedText style={[styles.stockQty, isCritical ? styles.criticalText : undefined]}>
                            {item.stock}
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary" style={styles.stockUnit}>
                            {item.unit}
                          </ThemedText>
                        </View>
                        <Pressable
                          onPress={() =>
                            router.push({ pathname: '/movement', params: { productId: item.id, type: 'MOVE_IN' } })
                          }
                          style={[styles.stepperButton, { borderColor: theme.backgroundElement }]}>
                          <ThemedText type="smallBold">+</ThemedText>
                        </Pressable>
                      </View>
                    </View>

                    {canManage && (
                      <View style={styles.rowActions}>
                        <Pressable
                          style={[styles.actionButton, { backgroundColor: theme.background }]}
                          onPress={() => setPinConfirm({ mode: 'EDIT', product: item })}>
                          <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} tintColor={theme.text} size={14} />
                          <ThemedText type="small">{t('common.edit')}</ThemedText>
                        </Pressable>
                        <Pressable
                          style={[styles.actionButton, styles.deleteButton]}
                          onPress={() => setPinConfirm({ mode: 'DELETE', product: item })}>
                          <SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} tintColor="#D93025" size={14} />
                          <ThemedText type="small" style={styles.criticalText}>
                            {t('common.delete')}
                          </ThemedText>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              }}
            />
            {moreBelow && (
              <View pointerEvents="none" style={[styles.scrollHint, { backgroundColor: theme.text }]}>
                <SymbolView name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }} tintColor={theme.background} size={18} />
              </View>
            )}
            </View>
          </>
        )}
      </SafeAreaView>

      {storeId != null && formModal && (
        <ProductFormModal
          storeId={storeId}
          product={formModal === 'create' ? null : formModal}
          zones={zones}
          categories={categories}
          onClose={() => setFormModal(null)}
          onSaved={refetch}
        />
      )}

      {storeId != null && pinConfirm && (
        <PinConfirmModal
          storeId={storeId}
          title={pinConfirm.mode === 'DELETE' ? t('stock.confirmDeleteTitle') : t('stock.confirmEditTitle')}
          description={
            pinConfirm.mode === 'DELETE'
              ? t('stock.confirmDeleteDesc', { name: pinConfirm.product.name })
              : t('stock.confirmEditDesc')
          }
          destructive={pinConfirm.mode === 'DELETE'}
          onCancel={() => setPinConfirm(null)}
          onVerified={() => {
            const { mode, product } = pinConfirm;
            setPinConfirm(null);
            if (mode === 'EDIT') setFormModal(product);
            else handleDelete(product);
          }}
        />
      )}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.two,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  loading: {
    marginTop: Spacing.five,
  },
  tilesScroll: {
    flexGrow: 0,
  },
  tilesRow: {
    gap: Spacing.two,
    paddingRight: Spacing.two,
    alignItems: 'flex-start',
  },
  tile: {
    width: 108,
    borderRadius: Spacing.three,
    borderWidth: 1.5,
    padding: Spacing.two,
    gap: 2,
  },
  tileValue: {
    fontSize: 26,
    lineHeight: 30,
    fontWeight: '800',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  searchInput: {
    flex: 1,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  listWrap: {
    flex: 1,
  },
  listContent: {
    gap: Spacing.two,
    paddingBottom: Spacing.five,
  },
  scrollHint: {
    position: 'absolute',
    bottom: Spacing.three,
    alignSelf: 'center',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
  row: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: Spacing.two,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  stepperButton: {
    width: 32,
    height: 32,
    borderRadius: Spacing.two,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonDisabled: {
    opacity: 0.3,
  },
  stepperValue: {
    minWidth: 52,
    alignItems: 'center',
  },
  stockQty: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '800',
  },
  stockUnit: {
    marginTop: -2,
  },
  rowActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: Spacing.one,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  deleteButton: {
    backgroundColor: '#D930251A',
  },
  criticalText: {
    color: '#D93025',
  },
});
