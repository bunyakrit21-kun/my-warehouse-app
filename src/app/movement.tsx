import { AxiosError } from 'axios';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinPad } from '@/components/pin-pad';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { verifyEmployeePin } from '@/lib/employees';
import { formatCashWithdrawal, formatMovement } from '@/lib/movements';
import { useProducts } from '@/lib/products-context';
import type {
  MovementType,
  RawCashWithdrawal,
  RawMovement,
} from '@/types/inventory';

type TxType = MovementType | 'CASH_OUT';

export default function MovementScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ type?: string; productId?: string }>();
  const { storeId, isLoading: isStoreLoading } = useCurrentStore();
  const { products, isLoading: isProductsLoading, refetch: refetchProducts } = useProducts();

  const QUICK_NOTES = t('movement.quickNotes', { returnObjects: true }) as string[];
  const QUICK_CASH_REASONS = t('movement.quickCashReasons', { returnObjects: true }) as string[];

  const TYPE_META: Record<TxType, { label: string; color: string; submitLabel: string }> = {
    MOVE_IN: { label: t('movement.typeMoveInLabel'), color: '#1B9C57', submitLabel: t('movement.typeMoveInSubmit') },
    MOVE_OUT: { label: t('movement.typeMoveOutLabel'), color: '#D93025', submitLabel: t('movement.typeMoveOutSubmit') },
    CASH_OUT: { label: t('movement.typeCashOutLabel'), color: '#C9820A', submitLabel: t('movement.typeCashOutSubmit') },
  };

  const [type, setType] = useState<TxType>(
    params.type === 'MOVE_OUT' || params.type === 'CASH_OUT' ? params.type : 'MOVE_IN',
  );
  const [movements, setMovements] = useState<RawMovement[] | null>(null);
  const [cashWithdrawals, setCashWithdrawals] = useState<RawCashWithdrawal[] | null>(null);

  const [selectedProductId, setSelectedProductId] = useState(params.productId ?? '');
  const [selectedZone, setSelectedZone] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [qty, setQty] = useState('1');
  const [note, setNote] = useState('');

  const [cashAmount, setCashAmount] = useState('');
  const [cashReason, setCashReason] = useState('');

  const [pin, setPin] = useState('');
  const [employeeName, setEmployeeName] = useState('');
  const [pinFailed, setPinFailed] = useState(false);
  const [isVerifyingPin, setIsVerifyingPin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [historyTab, setHistoryTab] = useState<'movements' | 'cash'>('movements');

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    Promise.all([
      api.get<RawMovement[]>(API_ROUTES.movements, { params: { storeId } }),
      api.get<RawCashWithdrawal[]>(API_ROUTES.cashWithdrawals, { params: { storeId } }),
    ]).then(([movementsRes, cashRes]) => {
      if (cancelled) return;
      setMovements(movementsRes.data);
      setCashWithdrawals(cashRes.data);
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const currentProduct = products?.find((p) => p.id === selectedProductId) ?? null;
  const isCashMode = type === 'CASH_OUT';
  const isOverStocked =
    type === 'MOVE_OUT' && !!currentProduct && Number(qty) > currentProduct.stock;

  const zones = useMemo(
    () => ['all', ...Array.from(new Set((products ?? []).map((p) => p.zone).filter(Boolean))).sort()],
    [products],
  );

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    return products.filter((p) => {
      const zoneOk = selectedZone === 'all' || p.zone === selectedZone;
      const searchOk = !productSearch || p.name.toLowerCase().includes(productSearch.toLowerCase());
      return zoneOk && searchOk;
    });
  }, [products, selectedZone, productSearch]);

  async function handlePinComplete(value: string) {
    if (storeId == null) return;
    setIsVerifyingPin(true);
    try {
      const employee = await verifyEmployeePin(value, storeId);
      setEmployeeName(employee.name);
      setPinFailed(false);
    } catch (error) {
      setEmployeeName(error instanceof Error ? error.message : t('common.pinInvalid'));
      setPinFailed(true);
    } finally {
      setIsVerifyingPin(false);
    }
  }

  function resetPin() {
    setPin('');
    setEmployeeName('');
    setPinFailed(false);
  }

  const canSubmit = isCashMode
    ? !!cashAmount && Number(cashAmount) > 0 && !!cashReason.trim() && pin.length === 4 && !!employeeName && !pinFailed
    : !!selectedProductId && !!qty && Number(qty) > 0 && pin.length === 4 && !!employeeName && !pinFailed && !isOverStocked;

  async function handleSubmit() {
    if (!canSubmit || storeId == null) return;
    setIsSubmitting(true);
    try {
      if (isCashMode) {
        await api.post(API_ROUTES.cashWithdrawals, {
          amount: Number(cashAmount),
          reason: cashReason.trim(),
          pin,
          storeId,
        });
        Alert.alert(t('movement.saveSuccessTitle'), t('movement.saveSuccessCash'));
      } else {
        await api.post(API_ROUTES.movements, {
          productId: selectedProductId,
          type,
          qty: Number(qty),
          note: note.trim(),
          pin,
          storeId,
        });
        await refetchProducts();
        Alert.alert(t('movement.saveSuccessTitle'), t('movement.saveSuccessGeneric'));
      }
      router.back();
    } catch (error) {
      const message =
        error instanceof AxiosError && error.response ? error.response.data?.error : undefined;
      Alert.alert(t('movement.saveFailTitle'), message ?? t('common.genericErrorMessage'));
    } finally {
      setIsSubmitting(false);
    }
  }

  const isLoading = isStoreLoading || isProductsLoading;
  const meta = TYPE_META[type];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <View style={styles.header}>
          <ThemedText type="title" style={styles.title}>
            {t('movement.title')}
          </ThemedText>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.text} size={20} />
          </Pressable>
        </View>

        {isLoading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={[styles.typeSwitch, { backgroundColor: theme.backgroundElement }]}>
              {(['MOVE_IN', 'MOVE_OUT', 'CASH_OUT'] as TxType[]).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => {
                    setType(t);
                    setQty('1');
                  }}
                  style={[styles.typeButton, type === t && { backgroundColor: TYPE_META[t].color }]}>
                  <ThemedText
                    type="smallBold"
                    style={type === t ? { color: '#ffffff' } : undefined}>
                    {TYPE_META[t].label}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            {isCashMode ? (
              <>
                <View style={styles.field}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                    {t('movement.cashAmountLabel')}
                  </ThemedText>
                  <TextInput
                    placeholder={t('movement.cashAmountPlaceholder')}
                    placeholderTextColor={theme.textSecondary}
                    value={cashAmount}
                    onChangeText={setCashAmount}
                    keyboardType="decimal-pad"
                    style={[styles.input, styles.inputBold, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                  />
                </View>

                <View style={styles.field}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                    {t('movement.cashReasonLabel')}
                  </ThemedText>
                  <View style={styles.chipRow}>
                    {QUICK_CASH_REASONS.map((reason) => (
                      <Pressable
                        key={reason}
                        onPress={() => setCashReason(reason)}
                        style={[
                          styles.chip,
                          { backgroundColor: cashReason === reason ? theme.text : theme.backgroundElement },
                        ]}>
                        <ThemedText
                          type="small"
                          style={cashReason === reason ? { color: theme.background } : undefined}>
                          {reason}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    placeholder={t('movement.cashReasonPlaceholder')}
                    placeholderTextColor={theme.textSecondary}
                    value={cashReason}
                    onChangeText={setCashReason}
                    multiline
                    style={[styles.input, styles.textarea, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                  />
                </View>
              </>
            ) : (
              <>
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                      {t('movement.selectProductLabel')}
                    </ThemedText>
                    {currentProduct && (
                      <ThemedText type="small" themeColor="textSecondary">
                        {t('movement.remainingStock')} <ThemedText type="smallBold">{currentProduct.stock}</ThemedText>{' '}
                        {currentProduct.unit}
                      </ThemedText>
                    )}
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chipRow}>
                    {zones.map((z) => (
                      <Pressable
                        key={z}
                        onPress={() => {
                          setSelectedZone(z);
                          setProductSearch('');
                        }}
                        style={[
                          styles.chip,
                          { backgroundColor: selectedZone === z ? theme.text : theme.backgroundElement },
                        ]}>
                        <ThemedText
                          type="small"
                          style={selectedZone === z ? { color: theme.background } : undefined}>
                          {z === 'all' ? t('movement.zoneAll') : t('movement.zonePrefix', { zone: z })}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <TextInput
                    placeholder={t('movement.searchPlaceholder')}
                    placeholderTextColor={theme.textSecondary}
                    value={productSearch}
                    onChangeText={setProductSearch}
                    style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text, marginTop: Spacing.two }]}
                  />

                  <ScrollView style={styles.productList} nestedScrollEnabled>
                    {filteredProducts.length === 0 ? (
                      <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>
                        {t('movement.noProductsFound')}
                      </ThemedText>
                    ) : (
                      <View style={styles.productGrid}>
                        {filteredProducts.map((p) => {
                          const isSelected = selectedProductId === p.id;
                          const lowStock = p.stock <= p.minStock;
                          return (
                            <Pressable
                              key={p.id}
                              onPress={() => {
                                setSelectedProductId(p.id);
                                setQty('1');
                              }}
                              style={[
                                styles.productCard,
                                {
                                  backgroundColor: isSelected ? theme.text : theme.backgroundElement,
                                },
                              ]}>
                              {p.image ? (
                                <Image source={{ uri: p.image }} style={styles.productThumb} resizeMode="cover" />
                              ) : (
                                <View
                                  style={[
                                    styles.productThumb,
                                    styles.productThumbFallback,
                                    { backgroundColor: isSelected ? '#ffffff1A' : theme.background },
                                  ]}>
                                  <SymbolView
                                    name={{ ios: 'shippingbox', android: 'inventory_2', web: 'inventory_2' }}
                                    tintColor={isSelected ? theme.background : theme.textSecondary}
                                    size={16}
                                  />
                                </View>
                              )}
                              <View style={styles.productInfo}>
                                <ThemedText
                                  type="small"
                                  numberOfLines={1}
                                  style={isSelected ? { color: theme.background } : undefined}>
                                  {p.name}
                                </ThemedText>
                                <ThemedText
                                  type="small"
                                  numberOfLines={1}
                                  style={
                                    isSelected
                                      ? { color: theme.background }
                                      : lowStock
                                        ? styles.criticalText
                                        : { color: theme.textSecondary }
                                  }>
                                  {p.stock} {p.unit}
                                  {p.zone ? ` · ${p.zone}` : ''}
                                </ThemedText>
                              </View>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </ScrollView>
                </View>

                <View style={styles.field}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                    {t('movement.qtyLabel')}
                  </ThemedText>
                  <View style={styles.qtyRow}>
                    <View style={[styles.qtyQuick, { backgroundColor: theme.backgroundElement }]}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Pressable
                          key={n}
                          onPress={() => setQty(String(n))}
                          style={[
                            styles.qtyQuickButton,
                            Number(qty) === n && { backgroundColor: theme.text },
                          ]}>
                          <ThemedText
                            type="smallBold"
                            style={Number(qty) === n ? { color: theme.background } : undefined}>
                            {n}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                    <TextInput
                      value={qty}
                      onChangeText={setQty}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        styles.qtyInput,
                        {
                          backgroundColor: isOverStocked ? '#D930251A' : theme.backgroundElement,
                          color: isOverStocked ? '#D93025' : theme.text,
                        },
                      ]}
                    />
                    <View style={[styles.unitBadge, { backgroundColor: theme.backgroundElement }]}>
                      <ThemedText type="small" themeColor="textSecondary">
                        {currentProduct ? currentProduct.unit : t('productForm.parLevelUnitFallback')}
                      </ThemedText>
                    </View>
                  </View>
                  {isOverStocked && currentProduct && (
                    <ThemedText type="small" style={styles.criticalText}>
                      {t('movement.overStock', { stock: currentProduct.stock, unit: currentProduct.unit })}
                    </ThemedText>
                  )}
                </View>

                <View style={styles.field}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                    {t('movement.noteLabel')}
                  </ThemedText>
                  <View style={styles.chipRow}>
                    {QUICK_NOTES.map((n) => (
                      <Pressable
                        key={n}
                        onPress={() => setNote(n)}
                        style={[styles.chip, { backgroundColor: note === n ? theme.text : theme.backgroundElement }]}>
                        <ThemedText type="small" style={note === n ? { color: theme.background } : undefined}>
                          {n}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                  <TextInput
                    placeholder={t('movement.notePlaceholder')}
                    placeholderTextColor={theme.textSecondary}
                    value={note}
                    onChangeText={setNote}
                    multiline
                    style={[styles.input, styles.textarea, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                  />
                </View>
              </>
            )}

            <View style={styles.pinSection}>
              <ThemedText type="smallBold" style={styles.pinLabel}>
                {t('movement.pinLabel')}
              </ThemedText>
              <PinPad
                value={pin}
                onChange={(v) => {
                  setPin(v);
                  if (v.length < 4) {
                    setEmployeeName('');
                    setPinFailed(false);
                  }
                }}
                onComplete={handlePinComplete}
                error={pinFailed}
              />
              {isVerifyingPin && (
                <ThemedText type="small" themeColor="textSecondary" style={styles.pinStatus}>
                  {t('movement.verifying')}
                </ThemedText>
              )}
              {!isVerifyingPin && !!employeeName && (
                <Pressable onPress={resetPin} style={styles.pinResult}>
                  <SymbolView
                    name={
                      pinFailed
                        ? { ios: 'xmark.circle', android: 'cancel', web: 'cancel' }
                        : { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }
                    }
                    tintColor={pinFailed ? '#D93025' : '#1B9C57'}
                    size={16}
                  />
                  <ThemedText type="small" style={pinFailed ? styles.criticalText : styles.successText}>
                    {employeeName}
                  </ThemedText>
                </Pressable>
              )}
            </View>

            <Pressable
              style={[
                styles.submit,
                { backgroundColor: canSubmit ? meta.color : theme.backgroundElement },
              ]}
              disabled={!canSubmit || isSubmitting}
              onPress={handleSubmit}>
              <ThemedText
                type="smallBold"
                style={canSubmit ? { color: '#ffffff' } : { color: theme.textSecondary }}>
                {isSubmitting ? t('movement.submitting') : meta.submitLabel}
              </ThemedText>
            </Pressable>

            <View style={styles.historySection}>
              <View style={[styles.historyTabSwitch, { backgroundColor: theme.backgroundElement }]}>
                <Pressable
                  onPress={() => setHistoryTab('movements')}
                  style={[styles.historyTabButton, historyTab === 'movements' && { backgroundColor: theme.background }]}>
                  <ThemedText type="smallBold">{t('movement.historyProducts')}</ThemedText>
                </Pressable>
                <Pressable
                  onPress={() => setHistoryTab('cash')}
                  style={[styles.historyTabButton, historyTab === 'cash' && { backgroundColor: theme.background }]}>
                  <ThemedText type="smallBold">{t('movement.historyCash')}</ThemedText>
                </Pressable>
              </View>

              {historyTab === 'movements' ? (
                !movements || movements.length === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary">
                    {t('movement.noMovements')}
                  </ThemedText>
                ) : (
                  <View style={{ gap: Spacing.two }}>
                    {movements.slice(0, 10).map((raw) => {
                      const m = formatMovement(raw);
                      return (
                        <View key={m.id} style={[styles.historyRow, { backgroundColor: theme.backgroundElement }]}>
                          <View style={styles.historyInfo}>
                            <ThemedText type="small" numberOfLines={1}>
                              {m.itemName}
                            </ThemedText>
                            <ThemedText type="small" themeColor="textSecondary">
                              {m.time} · {m.user}
                            </ThemedText>
                          </View>
                          <ThemedText
                            type="smallBold"
                            style={m.type === 'MOVE_IN' ? styles.successText : styles.criticalText}>
                            {m.type === 'MOVE_IN' ? '+' : '-'}
                            {m.qty} {m.unit}
                          </ThemedText>
                        </View>
                      );
                    })}
                  </View>
                )
              ) : !cashWithdrawals || cashWithdrawals.length === 0 ? (
                <ThemedText type="small" themeColor="textSecondary">
                  {t('movement.noCashWithdrawals')}
                </ThemedText>
              ) : (
                <View style={{ gap: Spacing.two }}>
                  {cashWithdrawals.slice(0, 10).map((raw) => {
                    const c = formatCashWithdrawal(raw);
                    return (
                      <View key={c.id} style={[styles.historyRow, { backgroundColor: theme.backgroundElement }]}>
                        <View style={styles.historyInfo}>
                          <ThemedText type="small" numberOfLines={1}>
                            {c.reason}
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">
                            {c.time} · {c.user}
                          </ThemedText>
                        </View>
                        <ThemedText type="smallBold" style={{ color: '#C9820A' }}>
                          -{c.amount.toLocaleString()} {t('common.currency')}
                        </ThemedText>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          </ScrollView>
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  title: {
    fontSize: 22,
    lineHeight: 28,
  },
  loading: {
    marginTop: Spacing.six,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
  },
  typeSwitch: {
    flexDirection: 'row',
    borderRadius: Spacing.three,
    padding: Spacing.half,
    gap: Spacing.half,
  },
  typeButton: {
    flex: 1,
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
    alignItems: 'center',
  },
  field: {
    gap: Spacing.one,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    marginBottom: Spacing.one,
  },
  input: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  inputBold: {
    fontWeight: '700',
  },
  textarea: {
    minHeight: 64,
    textAlignVertical: 'top',
    marginTop: Spacing.two,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  productList: {
    maxHeight: 260,
    marginTop: Spacing.two,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  productCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Spacing.two,
    padding: Spacing.two,
    gap: Spacing.two,
  },
  productThumb: {
    width: 36,
    height: 36,
    borderRadius: Spacing.one,
  },
  productThumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  productInfo: {
    flex: 1,
    gap: 2,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.four,
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  qtyQuick: {
    flexDirection: 'row',
    borderRadius: Spacing.two,
    padding: 2,
  },
  qtyQuickButton: {
    width: 34,
    height: 34,
    borderRadius: Spacing.one,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
  },
  unitBadge: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  pinSection: {
    alignItems: 'center',
    paddingTop: Spacing.two,
  },
  pinLabel: {
    marginBottom: Spacing.three,
    textAlign: 'center',
  },
  pinStatus: {
    marginTop: Spacing.three,
  },
  pinResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    marginTop: Spacing.three,
  },
  submit: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  historySection: {
    gap: Spacing.three,
  },
  historyTabSwitch: {
    flexDirection: 'row',
    borderRadius: Spacing.three,
    padding: Spacing.half,
    gap: Spacing.half,
  },
  historyTabButton: {
    flex: 1,
    alignItems: 'center',
    borderRadius: Spacing.two,
    paddingVertical: Spacing.two,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    borderRadius: Spacing.two,
    padding: Spacing.three,
  },
  historyInfo: {
    flex: 1,
    gap: 2,
  },
  criticalText: {
    color: '#D93025',
  },
  successText: {
    color: '#1B9C57',
  },
});
