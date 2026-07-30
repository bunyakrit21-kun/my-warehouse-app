import { AxiosError } from 'axios';
import * as ImagePicker from 'expo-image-picker';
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
import { getUnclosedDays } from '@/lib/closings';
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

  const [selectedItems, setSelectedItems] = useState<{ productId: string; qty: string }[]>(
    params.productId ? [{ productId: params.productId, qty: '1' }] : [],
  );
  const [selectedZone, setSelectedZone] = useState('all');
  const [productSearch, setProductSearch] = useState('');
  const [note, setNote] = useState('');

  const [cashAmount, setCashAmount] = useState('');
  const [cashReason, setCashReason] = useState('');
  const [cashPhoto, setCashPhoto] = useState<string | null>(null);
  const [unclosedDays, setUnclosedDays] = useState<string[]>([]);
  const [overdueShiftName, setOverdueShiftName] = useState<string | null>(null);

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
      api.get<{ overdue: boolean; shift: { name: string } | null }>(API_ROUTES.closingOverdue, { params: { storeId } }).catch(() => null),
      getUnclosedDays(storeId).catch(() => []),
    ]).then(([movementsRes, cashRes, overdueRes, unclosed]) => {
      if (cancelled) return;
      setMovements(movementsRes.data);
      setCashWithdrawals(cashRes.data);
      if (overdueRes?.data?.overdue) setOverdueShiftName(overdueRes.data.shift?.name ?? null);
      setUnclosedDays((unclosed ?? []).map((d) => d.businessDate));
    });
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  const isCashMode = type === 'CASH_OUT';
  const productById = (id: string) => products?.find((p) => p.id === id) ?? null;
  const overStockIds = new Set(
    type === 'MOVE_OUT'
      ? selectedItems.filter((it) => { const p = productById(it.productId); return p && Number(it.qty) > p.stock; }).map((it) => it.productId)
      : [],
  );
  const isBlocked = unclosedDays.length > 0 || !!overdueShiftName;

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

  function toggleProduct(productId: string) {
    setSelectedItems((prev) =>
      prev.some((it) => it.productId === productId)
        ? prev.filter((it) => it.productId !== productId)
        : [...prev, { productId, qty: '1' }],
    );
  }
  function setItemQty(productId: string, qty: string) {
    setSelectedItems((prev) => prev.map((it) => (it.productId === productId ? { ...it, qty } : it)));
  }

  async function pickPhoto(fromCamera: boolean) {
    // ขอสิทธิ์ก่อน — ถ้าไม่ได้จะเตือนแทน crash
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('', t('movement.photoPermissionDenied'));
      return;
    }
    const opts: ImagePicker.ImagePickerOptions = { quality: 0.6, base64: true, allowsEditing: true };
    try {
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync({ ...opts, mediaTypes: ['images'] });
      if (!res.canceled && res.assets[0]?.base64) {
        setCashPhoto(`data:image/jpeg;base64,${res.assets[0].base64}`);
      }
    } catch {
      Alert.alert('', t('common.genericErrorMessage'));
    }
  }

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

  const canSubmit = !isBlocked && (isCashMode
    ? !!cashAmount && Number(cashAmount) > 0 && !!cashReason.trim() && !!cashPhoto && pin.length === 4 && !!employeeName && !pinFailed
    : selectedItems.length > 0 && selectedItems.every((it) => Number(it.qty) > 0) && pin.length === 4 && !!employeeName && !pinFailed && overStockIds.size === 0);

  async function handleSubmit() {
    if (!canSubmit || storeId == null) return;
    if (unclosedDays.length > 0) return Alert.alert('', t('movement.unclosedBlock', { date: unclosedDays[0] }));
    if (overdueShiftName) return Alert.alert('', t('movement.overdueBlock', { name: overdueShiftName }));
    if (isCashMode && !cashPhoto) return Alert.alert('', t('movement.photoRequired'));
    setIsSubmitting(true);
    try {
      if (isCashMode) {
        await api.post(API_ROUTES.cashWithdrawals, {
          amount: Number(cashAmount),
          reason: cashReason.trim(),
          pin,
          storeId,
          photo: cashPhoto,
        });
        Alert.alert(t('movement.saveSuccessTitle'), t('movement.saveSuccessCash'));
      } else {
        await api.post(API_ROUTES.movements, {
          items: selectedItems.map((it) => ({ productId: it.productId, qty: Number(it.qty) })),
          type,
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
                  onPress={() => setType(t)}
                  style={[styles.typeButton, type === t && { backgroundColor: TYPE_META[t].color }]}>
                  <ThemedText
                    type="smallBold"
                    style={type === t ? { color: '#ffffff' } : undefined}>
                    {TYPE_META[t].label}
                  </ThemedText>
                </Pressable>
              ))}
            </View>

            {unclosedDays.length > 0 && (
              <View style={[styles.banner, { backgroundColor: '#D930251A' }]}>
                <ThemedText type="small" style={styles.bannerText}>
                  {t('movement.unclosedBlock', { date: unclosedDays[0] })}
                </ThemedText>
              </View>
            )}
            {overdueShiftName && (
              <View style={[styles.banner, { backgroundColor: '#C9820A1A' }]}>
                <ThemedText type="small" style={[styles.bannerText, { color: '#C9820A' }]}>
                  {t('movement.overdueBlock', { name: overdueShiftName })}
                </ThemedText>
              </View>
            )}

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

                <View style={styles.field}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                    {t('movement.addReceiptPhoto')} <ThemedText type="small" style={styles.criticalText}>*</ThemedText>
                  </ThemedText>
                  {!cashPhoto && (
                    <ThemedText type="small" style={styles.criticalText}>
                      {t('movement.photoRequired')}
                    </ThemedText>
                  )}
                  <View style={styles.photoRow}>
                    {cashPhoto && <Image source={{ uri: cashPhoto }} style={styles.photoPreview} resizeMode="cover" />}
                    <Pressable onPress={() => pickPhoto(true)} style={[styles.photoBtn, { backgroundColor: theme.backgroundElement }]}>
                      <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} tintColor={theme.text} size={16} />
                      <ThemedText type="small">{t('movement.photoFromCamera')}</ThemedText>
                    </Pressable>
                    <Pressable onPress={() => pickPhoto(false)} style={[styles.photoBtn, { backgroundColor: theme.backgroundElement }]}>
                      <SymbolView name={{ ios: 'photo', android: 'image', web: 'image' }} tintColor={theme.text} size={16} />
                      <ThemedText type="small">{t('movement.photoFromLibrary')}</ThemedText>
                    </Pressable>
                    {cashPhoto && (
                      <Pressable onPress={() => setCashPhoto(null)} hitSlop={8}>
                        <ThemedText type="small" style={styles.criticalText}>{t('movement.removePhoto')}</ThemedText>
                      </Pressable>
                    )}
                  </View>
                </View>
              </>
            ) : (
              <>
                <View style={styles.field}>
                  <View style={styles.labelRow}>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                      {t('movement.selectProductLabel')}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {t('movement.selectedItemsLabel')} <ThemedText type="smallBold">{selectedItems.length}</ThemedText>
                    </ThemedText>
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
                          const isSelected = selectedItems.some((it) => it.productId === p.id);
                          const lowStock = p.stock <= p.minStock;
                          return (
                            <Pressable
                              key={p.id}
                              onPress={() => toggleProduct(p.id)}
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
                              {isSelected && (
                                <View style={styles.checkmark}>
                                  <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} tintColor={theme.background} size={16} />
                                </View>
                              )}
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                  </ScrollView>
                </View>

                {selectedItems.length > 0 && (
                  <View style={styles.field}>
                    <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                      {t('movement.qtyLabel')}
                    </ThemedText>
                    {selectedItems.map((it) => {
                      const prod = productById(it.productId);
                      const over = overStockIds.has(it.productId);
                      return (
                        <View key={it.productId} style={[styles.selItemRow, { backgroundColor: theme.backgroundElement }]}>
                          <View style={styles.selItemInfo}>
                            <ThemedText type="small" numberOfLines={1}>{prod?.name ?? '-'}</ThemedText>
                            <ThemedText type="small" style={over ? styles.criticalText : { color: theme.textSecondary }}>
                              {prod?.stock ?? 0} {prod?.unit ?? ''}
                            </ThemedText>
                          </View>
                          <View style={styles.selItemQty}>
                            <Pressable onPress={() => setItemQty(it.productId, String(Math.max(1, Number(it.qty) - 1)))}
                              style={[styles.stepBtn, { backgroundColor: theme.background }]}>
                              <ThemedText type="smallBold">−</ThemedText>
                            </Pressable>
                            <TextInput value={it.qty} onChangeText={(v) => setItemQty(it.productId, v)} keyboardType="decimal-pad"
                              style={[styles.stepInput, { color: over ? '#D93025' : theme.text }]} />
                            <Pressable onPress={() => setItemQty(it.productId, String(Number(it.qty) + 1))}
                              style={[styles.stepBtn, { backgroundColor: theme.background }]}>
                              <ThemedText type="smallBold">+</ThemedText>
                            </Pressable>
                            <Pressable onPress={() => toggleProduct(it.productId)} hitSlop={8} style={styles.removeItem}>
                              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.textSecondary} size={14} />
                            </Pressable>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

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
  selItemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, padding: 8, marginBottom: 4 },
  selItemInfo: { flex: 1, gap: 2 },
  selItemQty: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepInput: { width: 44, textAlign: 'center', fontSize: 16, fontWeight: '600' },
  removeItem: { paddingLeft: 4 },
  banner: { borderRadius: 12, padding: 12, marginBottom: 8 },
  bannerText: { color: '#D93025', fontWeight: '700' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  photoPreview: { width: 56, height: 56, borderRadius: 12 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12 },
  checkmark: { position: 'absolute', top: 4, right: 4 },
  criticalText: {
    color: '#D93025',
  },
  successText: {
    color: '#1B9C57',
  },
});
