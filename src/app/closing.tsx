import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinPad } from '@/components/pin-pad';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { getClosingExpected, getUnclosedDays, submitClosing } from '@/lib/closings';
import { formatCurrency, formatTime } from '@/lib/format';
import type { ClosingExpected, ClosingResult } from '@/types/finance';

type Mode = 'handoff' | 'dayclose';

export default function ClosingScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: Mode = params.mode === 'dayclose' ? 'dayclose' : 'handoff';
  const isDayClose = mode === 'dayclose';
  const { storeId } = useCurrentStore();

  const [data, setData] = useState<ClosingExpected | null>(null);
  const [loading, setLoading] = useState(true);
  const [unclosed, setUnclosed] = useState<string[]>([]);

  const [cashSales, setCashSales] = useState('');
  const [counted, setCounted] = useState('');
  const [keptInput, setKeptInput] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [slip, setSlip] = useState<(ClosingResult & { counted: number; expected: number }) | null>(null);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    (async () => {
      try {
        const [expected, days] = await Promise.all([getClosingExpected(storeId), getUnclosedDays(storeId)]);
        if (cancelled) return;
        setData(expected);
        setUnclosed(days.map((d) => d.businessDate));
      } catch {
        // เงียบไว้ — หน้าจอจะแสดงสถานะว่างแทน crash
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [storeId]);

  const countedNum = Number(counted) || 0;
  const salesNum = Number(cashSales) || 0;
  const expected = data ? data.openingFloat + salesNum - data.withdrawalsTotal : 0;
  const difference = countedNum - expected;
  const hasCounted = counted !== '';
  const drawerFloat = data?.drawerFloat ?? 0;
  const kept = keptInput !== null ? Number(keptInput) || 0 : drawerFloat;
  const cashOut = Math.max(0, countedNum - kept);
  const country = 'TH';

  const canSubmit = useMemo(
    () => unclosed.length === 0 && hasCounted && countedNum >= 0 && (!isDayClose || kept <= countedNum),
    [unclosed.length, hasCounted, countedNum, isDayClose, kept],
  );

  async function handlePinComplete(value: string) {
    if (!data || storeId == null) return;
    setSubmitting(true);
    setPinError('');
    try {
      const result = await submitClosing({
        storeId,
        shiftId: data.shift?.id ?? null,
        cashSales: salesNum,
        countedAmount: countedNum,
        countMethod: 'quick',
        discrepancyReason: difference !== 0 ? reason : null,
        pin: value,
        isDayClose,
        keptInDrawer: isDayClose ? kept : undefined,
      });
      if (isDayClose) {
        setShowPin(false);
        setSlip({ ...result, counted: countedNum, expected });
      } else {
        router.back();
      }
    } catch (err) {
      setPinError(err instanceof Error ? err.message : t('common.genericErrorMessage'));
      setPin('');
    } finally {
      setSubmitting(false);
    }
  }

  const REASONS: { code: string; label: string }[] = [
    { code: 'wrong_change', label: t('closing.reasonWrongChange') },
    { code: 'missed_withdrawal_log', label: t('closing.reasonMissedLog') },
    { code: 'counterfeit_damaged', label: t('closing.reasonCounterfeit') },
    { code: 'other', label: t('closing.reasonOther') },
  ];

  // ---------- ใบสรุปหลังปิดร้านสำเร็จ ----------
  if (slip) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <ScrollView contentContainerStyle={styles.slipScroll}>
            <View style={[styles.slipCard, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.slipHeader}>
                <View style={[styles.successIcon, { backgroundColor: '#1B9C571A' }]}>
                  <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} tintColor="#1B9C57" size={26} />
                </View>
                <ThemedText type="smallBold" style={styles.slipTitle}>{t('closing.slipTitle')}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {data?.businessDate?.slice(0, 10)} · {t('closing.slipClosedBy', { name: slip.closedByName })}
                </ThemedText>
              </View>
              <View style={styles.slipDivider} />
              <SlipRow label={t('closing.openingLabel')} value={formatCurrency(data?.openingFloat ?? 0, country)} />
              <SlipRow label={t('closing.cashSalesLabel')} value={formatCurrency(salesNum, country)} />
              <SlipRow label={t('closing.withdrawalsLabel')} value={`−${formatCurrency(data?.withdrawalsTotal ?? 0, country)}`} danger />
              <SlipRow label={t('closing.expectedLabel')} value={formatCurrency(slip.expected, country)} />
              <SlipRow label={t('closing.countedLabel')} value={formatCurrency(slip.counted, country)} />
              <SlipRow
                label={t('closing.differenceLabel')}
                value={difference === 0 ? t('closing.diffExact') : `${difference > 0 ? '+' : '-'}${formatCurrency(Math.abs(difference), country)}`}
                accent={difference === 0 ? '#1B9C57' : difference > 0 ? '#1B9C57' : '#D93025'}
              />
              <View style={styles.slipDivider} />
              <SlipRow label={t('closing.cashOutLabel')} value={formatCurrency(slip.cashOut ?? 0, country)} big />
              <SlipRow label={t('closing.keptRemain')} value={formatCurrency(slip.keptInDrawer ?? 0, country)} accent="#1B9C57" />
            </View>
            <Pressable style={[styles.submitBtn, { backgroundColor: theme.text }]} onPress={() => router.back()}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>{t('closing.done')}</ThemedText>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.text} size={20} />
          </Pressable>
          <ThemedText type="smallBold">{isDayClose ? t('closing.daycloseTitle') : t('closing.handoffTitle')}</ThemedText>
          <View style={{ width: 20 }} />
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {unclosed.length > 0 && (
              <View style={styles.blockBanner}>
                <ThemedText type="small" style={styles.blockText}>
                  {t('closing.unclosedBlock', { date: unclosed[0] })}
                </ThemedText>
              </View>
            )}

            {/* ยอดรับต่อ */}
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.rowBetween}>
                <ThemedText type="small" themeColor="textSecondary">{t('closing.openingLabel')}</ThemedText>
                <ThemedText type="smallBold">{formatCurrency(data?.openingFloat ?? 0, country)}</ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                {data?.openingIsNewDay
                  ? t('closing.openingNewDay')
                  : t('closing.openingBy', {
                      name: data?.openingFrom?.closedByName ?? '-',
                      time: data?.openingFrom ? formatTime(data.openingFrom.createdAt) : '-',
                    })}
              </ThemedText>
              {(data?.withdrawalsTotal ?? 0) > 0 && (
                <View style={styles.rowBetween}>
                  <ThemedText type="small" themeColor="textSecondary">{t('closing.withdrawalsLabel')}</ThemedText>
                  <ThemedText type="smallBold" style={{ color: '#D93025' }}>−{formatCurrency(data?.withdrawalsTotal ?? 0, country)}</ThemedText>
                </View>
              )}
            </View>

            {!isDayClose && (
              <View style={styles.hintCard}>
                <ThemedText type="small" themeColor="textSecondary">{t('closing.handoffHint')}</ThemedText>
              </View>
            )}

            {/* ยอดขายเงินสด */}
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="textSecondary">{t('closing.cashSalesLabel')}</ThemedText>
              <TextInput
                value={cashSales}
                onChangeText={setCashSales}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text, borderColor: theme.background }]}
              />
            </View>

            {/* เงินที่นับแยกเหลือไว้ (dayclose ขั้นที่ 1) */}
            {isDayClose && (
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" themeColor="textSecondary">{t('closing.keptLabel')}</ThemedText>
                <TextInput
                  value={keptInput ?? String(drawerFloat)}
                  onChangeText={setKeptInput}
                  keyboardType="numeric"
                  style={[styles.input, { color: theme.text, borderColor: theme.background }]}
                />
                <ThemedText type="small" themeColor="textSecondary" style={styles.hint}>
                  {t('closing.keptHint')} · {formatCurrency(drawerFloat, country)}
                </ThemedText>
              </View>
            )}

            {/* ยอดที่นับได้ */}
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="textSecondary">{t('closing.countedLabel')}</ThemedText>
              <TextInput
                value={counted}
                onChangeText={setCounted}
                keyboardType="numeric"
                placeholder={t('closing.countedPlaceholder')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.inputBig, { color: theme.text, borderColor: theme.background }]}
              />
            </View>

            {/* สรุป */}
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.rowBetween}>
                <ThemedText type="small" themeColor="textSecondary">{t('closing.expectedLabel')}</ThemedText>
                <ThemedText type="smallBold">{formatCurrency(expected, country)}</ThemedText>
              </View>
              <View style={styles.rowBetween}>
                <ThemedText type="small" themeColor="textSecondary">{t('closing.differenceLabel')}</ThemedText>
                {!hasCounted ? (
                  <ThemedText type="small" themeColor="textSecondary">—</ThemedText>
                ) : difference === 0 ? (
                  <ThemedText type="smallBold" style={{ color: '#1B9C57' }}>{t('closing.diffExact')}</ThemedText>
                ) : (
                  <ThemedText type="smallBold" style={{ color: difference > 0 ? '#1B9C57' : '#D93025' }}>
                    {difference > 0 ? '+' : '-'}{formatCurrency(Math.abs(difference), country)} ({difference > 0 ? t('closing.diffOver') : t('closing.diffShort')})
                  </ThemedText>
                )}
              </View>
              {isDayClose && hasCounted && (
                <>
                  <View style={styles.slipDivider} />
                  <View style={styles.rowBetween}>
                    <ThemedText type="small" themeColor="textSecondary">{t('closing.cashOutLabel')}</ThemedText>
                    <ThemedText type="smallBold">{formatCurrency(cashOut, country)}</ThemedText>
                  </View>
                  <View style={styles.rowBetween}>
                    <ThemedText type="small" themeColor="textSecondary">{t('closing.keptRemain')}</ThemedText>
                    <ThemedText type="smallBold" style={{ color: '#1B9C57' }}>{formatCurrency(Math.min(countedNum, kept), country)}</ThemedText>
                  </View>
                </>
              )}
            </View>

            {/* เหตุผลผลต่าง */}
            {hasCounted && difference !== 0 && (
              <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="small" themeColor="textSecondary">{t('closing.reasonLabel')}</ThemedText>
                <View style={styles.reasonRow}>
                  {REASONS.map((r) => (
                    <Pressable
                      key={r.code}
                      onPress={() => setReason(r.code)}
                      style={[styles.reasonChip, { backgroundColor: reason === r.code ? theme.text : theme.background }]}>
                      <ThemedText type="small" style={{ color: reason === r.code ? theme.background : theme.text }}>{r.label}</ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            <Pressable
              disabled={!canSubmit}
              style={[styles.submitBtn, { backgroundColor: canSubmit ? '#1B9C57' : theme.backgroundElement }]}
              onPress={() => setShowPin(true)}>
              <ThemedText type="smallBold" style={{ color: canSubmit ? '#FFFFFF' : theme.textSecondary }}>
                {isDayClose ? t('closing.submit') : t('closing.submitHandoff')}
              </ThemedText>
            </Pressable>
          </ScrollView>
        )}

        {/* PIN sheet */}
        {showPin && (
          <View style={styles.pinBackdrop}>
            <ThemedView style={[styles.pinCard, { backgroundColor: theme.background }]}>
              <ThemedText type="smallBold" style={styles.pinTitle}>{t('closing.confirmPin')}</ThemedText>
              {submitting ? (
                <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
              ) : (
                <PinPad value={pin} onChange={(v) => { setPin(v); setPinError(''); }} onComplete={handlePinComplete} error={!!pinError} />
              )}
              {!!pinError && <ThemedText type="small" style={styles.error}>{pinError}</ThemedText>}
              <Pressable style={[styles.cancel, { backgroundColor: theme.backgroundElement }]} onPress={() => { setShowPin(false); setPin(''); setPinError(''); }}>
                <ThemedText type="smallBold">{t('common.cancel')}</ThemedText>
              </Pressable>
            </ThemedView>
          </View>
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

function SlipRow({ label, value, danger, accent, big }: { label: string; value: string; danger?: boolean; accent?: string; big?: boolean }) {
  return (
    <View style={styles.rowBetween}>
      <ThemedText type={big ? 'smallBold' : 'small'} themeColor={big ? undefined : 'textSecondary'}>{label}</ThemedText>
      <ThemedText type="smallBold" style={{ color: accent ?? (danger ? '#D93025' : undefined), fontSize: big ? 18 : undefined }}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  loading: { marginTop: Spacing.five },
  scroll: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.six, gap: Spacing.three },
  slipScroll: { padding: Spacing.four, gap: Spacing.three },
  card: { borderRadius: Spacing.three, padding: Spacing.four, gap: Spacing.two },
  hintCard: { paddingHorizontal: Spacing.two },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { marginTop: 2 },
  input: { borderWidth: 1, borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 18, fontWeight: '600', textAlign: 'right' },
  inputBig: { borderWidth: 1, borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 24, fontWeight: '700', textAlign: 'center' },
  reasonRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, marginTop: Spacing.one },
  reasonChip: { borderRadius: Spacing.four, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  submitBtn: { borderRadius: Spacing.three, paddingVertical: Spacing.three, alignItems: 'center', marginTop: Spacing.two },
  blockBanner: { backgroundColor: '#D930251A', borderRadius: Spacing.three, padding: Spacing.three },
  blockText: { color: '#D93025', fontWeight: '700' },
  slipDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#8E8E9333', marginVertical: Spacing.one },
  slipCard: { borderRadius: Spacing.four, padding: Spacing.five, gap: Spacing.two },
  slipHeader: { alignItems: 'center', gap: Spacing.one },
  successIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.one },
  slipTitle: { fontSize: 16 },
  pinBackdrop: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'flex-end' },
  pinCard: { width: '100%', borderTopLeftRadius: Spacing.four, borderTopRightRadius: Spacing.four, padding: Spacing.five, alignItems: 'center', gap: Spacing.three },
  pinTitle: { fontSize: 16 },
  error: { color: '#D93025' },
  cancel: { borderRadius: Spacing.three, paddingVertical: Spacing.two, paddingHorizontal: Spacing.five },
});
