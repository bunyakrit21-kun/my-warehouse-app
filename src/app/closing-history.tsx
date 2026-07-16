import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { backfillClosing, getClosingOverview, getUnclosedDays, markClosedDay } from '@/lib/closings';
import { formatCurrency, formatTime, todayBusinessMonth } from '@/lib/format';
import type { ClosingOverview, OverviewClosing } from '@/types/finance';

const shiftCashOf = (c: OverviewClosing) =>
  Number(c.countedAmount) - Number(c.openingFloat) + Number(c.withdrawalsTotal);

export default function ClosingHistoryScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId } = useCurrentStore();
  const country = 'TH';

  const [month] = useState(todayBusinessMonth());
  const [data, setData] = useState<ClosingOverview | null>(null);
  const [unclosed, setUnclosed] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [resolveDay, setResolveDay] = useState<string | null>(null);
  const [resolveMode, setResolveMode] = useState<'backfill' | 'dayoff'>('backfill');
  const [salesInput, setSalesInput] = useState('');
  const [reasonInput, setReasonInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async (sid: number) => {
    const [ov, un] = await Promise.all([getClosingOverview(sid, month), getUnclosedDays(sid)]);
    setData(ov);
    setUnclosed(un.map((d) => d.businessDate));
  }, [month]);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setLoading(false) only fires once the fetch settles, guarded by `cancelled`
    load(storeId).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [storeId, load]);

  const closedDaySet = useMemo(() => new Set((data?.closedDays ?? []).map((d) => d.businessDate)), [data]);
  const byDay = useMemo(() => {
    const m = new Map<string, OverviewClosing[]>();
    for (const c of data?.closings ?? []) {
      const k = c.businessDate.slice(0, 10);
      m.set(k, [...(m.get(k) ?? []), c]);
    }
    return m;
  }, [data]);

  // วันที่จะแสดง: มีการปิด + วันค้าง + วันหยุด (ใหม่→เก่า)
  const days = useMemo(() => {
    const set = new Set<string>([...byDay.keys(), ...unclosed, ...closedDaySet]);
    return [...set].sort((a, b) => (a < b ? 1 : -1));
  }, [byDay, unclosed, closedDaySet]);

  async function submitBackfill() {
    if (!resolveDay || storeId == null) return;
    setErr(''); setBusy(true);
    try {
      await backfillClosing(storeId, resolveDay, Number(salesInput) || 0);
      setResolveDay(null); setSalesInput('');
      await load(storeId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('common.genericErrorMessage'));
    } finally { setBusy(false); }
  }
  async function submitDayoff() {
    if (!resolveDay || storeId == null) return;
    setErr(''); setBusy(true);
    try {
      await markClosedDay(storeId, resolveDay, reasonInput || undefined);
      setResolveDay(null); setReasonInput('');
      await load(storeId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('common.genericErrorMessage'));
    } finally { setBusy(false); }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
          </Pressable>
          <ThemedText type="smallBold">{t('owner.hist.title')}</ThemedText>
          <View style={{ width: 20 }} />
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {unclosed.length > 0 && (
              <View style={styles.blockBanner}>
                <ThemedText type="smallBold" style={styles.blockText}>⚠️ {t('owner.hist.unclosedTitle')} ({unclosed.length})</ThemedText>
                <ThemedText type="small" style={styles.blockText}>{t('owner.hist.unclosedBody')}</ThemedText>
              </View>
            )}

            {days.map((ds) => {
              const list = byDay.get(ds) ?? [];
              const isDayClosed = list.some((c) => c.isDayClose);
              const isPending = unclosed.includes(ds);
              const isDayOff = closedDaySet.has(ds);
              const reason = data?.closedDays.find((d) => d.businessDate === ds)?.reason;
              return (
                <View key={ds} style={[styles.dayCard, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.dayHeader}>
                    <ThemedText type="smallBold">{ds}</ThemedText>
                    {isDayClosed && <Badge label={t('owner.hist.dayClosed')} color="#1B9C57" />}
                    {isDayOff && <Badge label={t('owner.hist.dayOff')} color={theme.textSecondary} />}
                  </View>

                  {isPending && (
                    <View style={styles.pendingBox}>
                      <ThemedText type="small" style={styles.blockText}>{t('owner.hist.noClosing')}</ThemedText>
                      <View style={styles.resolveBtns}>
                        <Pressable style={[styles.smallBtn, { backgroundColor: theme.text }]}
                          onPress={() => { setResolveDay(ds); setResolveMode('backfill'); setSalesInput(''); setErr(''); }}>
                          <ThemedText type="small" style={{ color: theme.background }}>{t('owner.hist.backfill')}</ThemedText>
                        </Pressable>
                        <Pressable style={[styles.smallBtn, { backgroundColor: theme.background }]}
                          onPress={() => { setResolveDay(ds); setResolveMode('dayoff'); setReasonInput(''); setErr(''); }}>
                          <ThemedText type="small">{t('owner.hist.markDayOff')}</ThemedText>
                        </Pressable>
                      </View>
                    </View>
                  )}

                  {isDayOff && reason ? <ThemedText type="small" themeColor="textSecondary">{reason}</ThemedText> : null}

                  {list.map((c) => {
                    const diff = Number(c.difference);
                    return (
                      <View key={c.id} style={styles.txRow}>
                        <View style={styles.txInfo}>
                          <ThemedText type="small" numberOfLines={1}>
                            {c.shiftName ?? '-'}{c.isDayClose ? ' · ปิดร้าน' : ''} · {c.closedByName ?? '-'}
                            <ThemedText type="small" themeColor="textSecondary"> · {formatTime(c.createdAt)}</ThemedText>
                          </ThemedText>
                          <ThemedText type="small" themeColor="textSecondary">
                            {t('owner.hist.shiftCash')}: {formatCurrency(shiftCashOf(c), country)}
                          </ThemedText>
                        </View>
                        <ThemedText type="smallBold" style={{ color: diff === 0 ? theme.textSecondary : diff > 0 ? '#1B9C57' : '#D93025' }}>
                          {diff === 0 ? 'ตรง' : `${diff > 0 ? '+' : '-'}${formatCurrency(Math.abs(diff), country)}`}
                        </ThemedText>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* resolve modal */}
        <Modal visible={!!resolveDay} transparent animationType="slide" onRequestClose={() => setResolveDay(null)}>
          <View style={styles.backdrop}>
            <ThemedView style={[styles.sheet, { backgroundColor: theme.background }]}>
              <ThemedText type="smallBold" style={styles.sheetTitle}>{resolveDay}</ThemedText>
              <View style={styles.typeRow}>
                {(['backfill', 'dayoff'] as const).map((m) => (
                  <Pressable key={m} onPress={() => setResolveMode(m)}
                    style={[styles.typeChip, { backgroundColor: resolveMode === m ? theme.text : theme.backgroundElement }]}>
                    <ThemedText type="smallBold" style={{ color: resolveMode === m ? theme.background : theme.textSecondary }}>
                      {m === 'backfill' ? t('owner.hist.backfill') : t('owner.hist.markDayOff')}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
              {resolveMode === 'backfill' ? (
                <TextInput value={salesInput} onChangeText={setSalesInput} keyboardType="numeric"
                  placeholder={t('owner.hist.backfillSalesLabel')} placeholderTextColor={theme.textSecondary}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]} />
              ) : (
                <TextInput value={reasonInput} onChangeText={setReasonInput}
                  placeholder={t('owner.hist.dayOffReason')} placeholderTextColor={theme.textSecondary}
                  style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]} />
              )}
              {!!err && <ThemedText type="small" style={styles.blockText}>{err}</ThemedText>}
              <View style={styles.sheetBtns}>
                <Pressable style={[styles.btn, { backgroundColor: theme.backgroundElement }]} onPress={() => setResolveDay(null)}>
                  <ThemedText type="smallBold">{t('common.cancel')}</ThemedText>
                </Pressable>
                <Pressable style={[styles.btn, { backgroundColor: '#1B9C57' }]} disabled={busy}
                  onPress={resolveMode === 'backfill' ? submitBackfill : submitDayoff}>
                  <ThemedText type="smallBold" style={{ color: '#FFFFFF' }}>{busy ? '…' : t('owner.hist.confirm')}</ThemedText>
                </Pressable>
              </View>
            </ThemedView>
          </View>
        </Modal>
      </SafeAreaView>
    </ThemedView>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: `${color}1A` }]}>
      <ThemedText type="small" style={{ color }}>{label}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  loading: { marginTop: Spacing.five },
  scroll: { padding: Spacing.four, gap: Spacing.two },
  blockBanner: { backgroundColor: '#D930251A', borderRadius: Spacing.three, padding: Spacing.three, gap: 2 },
  blockText: { color: '#D93025' },
  dayCard: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two },
  dayHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  badge: { borderRadius: Spacing.four, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  pendingBox: { gap: Spacing.two },
  resolveBtns: { flexDirection: 'row', gap: Spacing.two },
  smallBtn: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one, borderRadius: Spacing.two },
  txRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  txInfo: { flex: 1, gap: 2 },
  backdrop: { flex: 1, backgroundColor: '#00000066', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Spacing.four, borderTopRightRadius: Spacing.four, padding: Spacing.five, gap: Spacing.three },
  sheetTitle: { fontSize: 16 },
  typeRow: { flexDirection: 'row', gap: Spacing.two },
  typeChip: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: Spacing.two },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  sheetBtns: { flexDirection: 'row', gap: Spacing.two },
  btn: { flex: 1, alignItems: 'center', paddingVertical: Spacing.three, borderRadius: Spacing.three },
});
