import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import {
  computePreview, createPayrollPeriod, getPayrollDetail, getPayrollPeriods,
  reopenPayroll, savePayroll, type PayrollLineInput,
} from '@/lib/payroll';
import { formatCurrency } from '@/lib/format';
import { DateField } from '@/components/date-field';
import type { PayrollDetail, PayrollPeriod } from '@/types/finance';

type Row = {
  userId: number; name: string; duty: string | null;
  payType: 'monthly' | 'hourly'; hours: string; monthlyAmount: string; hourlyRate: string;
};

export default function PayrollScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId } = useCurrentStore();
  const country = 'TH';

  const [periods, setPeriods] = useState<PayrollPeriod[]>([]);
  const [detail, setDetail] = useState<PayrollDetail | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [tipPool, setTipPool] = useState('0');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cStart, setCStart] = useState('');
  const [cEnd, setCEnd] = useState('');
  const [cTip, setCTip] = useState('');

  const loadPeriods = useCallback(async (sid: number) => {
    setPeriods(await getPayrollPeriods(sid));
  }, []);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setLoading(false) only fires once the fetch settles, guarded by `cancelled`
    loadPeriods(storeId).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [storeId, loadPeriods]);

  async function openPeriod(id: number) {
    const d = await getPayrollDetail(id);
    setDetail(d);
    setTipPool(String(d.tipPool));
    setRows(d.lines.map((l) => ({
      userId: l.userId, name: l.name, duty: l.duty, payType: l.payType,
      hours: String(Number(l.hours)), monthlyAmount: String(Number(l.monthlyAmount)), hourlyRate: String(Number(l.hourlyRate)),
    })));
  }

  async function create() {
    if (storeId == null) return;
    setBusy(true);
    try {
      const id = await createPayrollPeriod({ storeId, name: cName, startDate: cStart, endDate: cEnd, tipPool: Number(cTip) || 0 });
      setCreateOpen(false); setCName(''); setCStart(''); setCEnd(''); setCTip('');
      await loadPeriods(storeId);
      await openPeriod(id);
    } catch (e) {
      Alert.alert('', e instanceof Error ? e.message : t('common.genericErrorMessage'));
    } finally { setBusy(false); }
  }

  const num = (v: string) => Number(v) || 0;
  const preview = computePreview(rows.map((r) => ({ payType: r.payType, hours: num(r.hours), monthlyAmount: num(r.monthlyAmount), hourlyRate: num(r.hourlyRate) })), num(tipPool));
  const sumBase = preview.reduce((s, p) => s + p.base, 0);
  const sumTip = preview.reduce((s, p) => s + p.tip, 0);
  const locked = detail?.status === 'paid';

  function setRow(i: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  async function save(action: 'save' | 'finalize') {
    if (!detail || storeId == null) return;
    if (action === 'finalize') {
      const ok = await new Promise<boolean>((res) => Alert.alert(t('owner.pay.finalize'), formatCurrency(sumBase, country), [
        { text: t('common.cancel'), onPress: () => res(false), style: 'cancel' },
        { text: t('owner.pay.finalize'), onPress: () => res(true) },
      ]));
      if (!ok) return;
    }
    setBusy(true);
    try {
      const lines: PayrollLineInput[] = rows.map((r) => ({
        userId: r.userId, payType: r.payType, hours: num(r.hours), monthlyAmount: num(r.monthlyAmount), hourlyRate: num(r.hourlyRate),
      }));
      await savePayroll(detail.id, action, num(tipPool), lines);
      await loadPeriods(storeId);
      await openPeriod(detail.id);
    } catch (e) {
      Alert.alert('', e instanceof Error ? e.message : t('common.genericErrorMessage'));
    } finally { setBusy(false); }
  }

  async function reopen() {
    if (!detail || storeId == null) return;
    setBusy(true);
    try {
      await reopenPayroll(detail.id);
      await loadPeriods(storeId);
      await openPeriod(detail.id);
    } finally { setBusy(false); }
  }

  // ------- editor view -------
  if (detail) {
    return (
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <Pressable onPress={() => setDetail(null)} hitSlop={12}>
              <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
            </Pressable>
            <ThemedText type="smallBold" numberOfLines={1}>{detail.name}</ThemedText>
            <View style={{ width: 20 }} />
          </View>
          <ScrollView contentContainerStyle={styles.scroll}>
            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="small" themeColor="textSecondary">{t('owner.pay.tipPool')}</ThemedText>
              <TextInput value={tipPool} onChangeText={setTipPool} keyboardType="numeric" editable={!locked}
                style={[styles.tipInput, { color: theme.text, backgroundColor: theme.background }]} />
            </View>

            {rows.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('owner.pay.noStaff')}</ThemedText>
            ) : rows.map((r, i) => (
              <View key={r.userId} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                <View style={styles.rowBetween}>
                  <ThemedText type="smallBold">{r.name}{r.duty ? ` · ${r.duty}` : ''}</ThemedText>
                  <ThemedText type="smallBold">{formatCurrency(preview[i].base + preview[i].tip, country)}</ThemedText>
                </View>
                <View style={styles.typeRow}>
                  {(['monthly', 'hourly'] as const).map((ty) => (
                    <Pressable key={ty} disabled={locked} onPress={() => setRow(i, { payType: ty })}
                      style={[styles.typeChip, { backgroundColor: r.payType === ty ? theme.text : theme.background }]}>
                      <ThemedText type="small" style={{ color: r.payType === ty ? theme.background : theme.textSecondary }}>
                        {ty === 'monthly' ? t('owner.pay.monthly') : t('owner.pay.hourly')}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.inputRow}>
                  <View style={styles.inputCol}>
                    <ThemedText type="small" themeColor="textSecondary">{t('owner.pay.rate')}</ThemedText>
                    {r.payType === 'hourly' ? (
                      <TextInput value={r.hourlyRate} onChangeText={(v) => setRow(i, { hourlyRate: v })} keyboardType="numeric" editable={!locked}
                        style={[styles.cellInput, { color: theme.text, backgroundColor: theme.background }]} />
                    ) : (
                      <TextInput value={r.monthlyAmount} onChangeText={(v) => setRow(i, { monthlyAmount: v })} keyboardType="numeric" editable={!locked}
                        style={[styles.cellInput, { color: theme.text, backgroundColor: theme.background }]} />
                    )}
                  </View>
                  <View style={styles.inputCol}>
                    <ThemedText type="small" themeColor="textSecondary">{t('owner.pay.hours')}</ThemedText>
                    <TextInput value={r.hours} onChangeText={(v) => setRow(i, { hours: v })} keyboardType="numeric" editable={!locked}
                      style={[styles.cellInput, { color: theme.text, backgroundColor: theme.background }]} />
                  </View>
                </View>
                <View style={styles.rowBetween}>
                  <ThemedText type="small" themeColor="textSecondary">{t('owner.pay.base')}: {formatCurrency(preview[i].base, country)}</ThemedText>
                  <ThemedText type="small" style={{ color: '#1B9C57' }}>{t('owner.pay.tip')}: {formatCurrency(preview[i].tip, country)}</ThemedText>
                </View>
              </View>
            ))}

            <View style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.rowBetween}>
                <ThemedText type="smallBold">{t('owner.pay.totalAll')}</ThemedText>
                <ThemedText type="smallBold">{formatCurrency(sumBase + sumTip, country)}</ThemedText>
              </View>
              <View style={styles.rowBetween}>
                <ThemedText type="small" themeColor="textSecondary">{t('owner.pay.base')}: {formatCurrency(sumBase, country)}</ThemedText>
                <ThemedText type="small" style={{ color: '#1B9C57' }}>{t('owner.pay.tip')}: {formatCurrency(sumTip, country)}</ThemedText>
              </View>
            </View>

            {locked ? (
              <View style={styles.actionRow}>
                <ThemedText type="small" style={{ color: '#1B9C57', flex: 1 }}>✓ {t('owner.pay.paidNote')}</ThemedText>
                <Pressable style={[styles.btn, { backgroundColor: theme.backgroundElement }]} disabled={busy} onPress={reopen}>
                  <ThemedText type="smallBold">{t('owner.pay.reopen')}</ThemedText>
                </Pressable>
              </View>
            ) : (
              <View style={styles.actionRow}>
                <Pressable style={[styles.btn, { backgroundColor: theme.backgroundElement }]} disabled={busy} onPress={() => save('save')}>
                  <ThemedText type="smallBold">{t('owner.pay.saveDraft')}</ThemedText>
                </Pressable>
                <Pressable style={[styles.btn, { backgroundColor: theme.text }]} disabled={busy} onPress={() => save('finalize')}>
                  <ThemedText type="smallBold" style={{ color: theme.background }}>{t('owner.pay.finalize')}</ThemedText>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    );
  }

  // ------- period list view -------
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
          </Pressable>
          <ThemedText type="smallBold">{t('owner.pay.title')}</ThemedText>
          <Pressable onPress={() => {
            // ค่าเริ่มต้น: ต้นเดือน–วันนี้ (ส่วนใหญ่กรอกครั้งเดียวจบ)
            const now = new Date();
            const first = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
            const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            setCStart((v) => v || first);
            setCEnd((v) => v || today);
            setCreateOpen(true);
          }} hitSlop={12}>
            <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={theme.text} size={20} />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {periods.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('owner.pay.noPeriods')}</ThemedText>
            ) : periods.map((p) => (
              <Pressable key={p.id} onPress={() => openPeriod(p.id)} style={[styles.card, styles.rowBetween, { backgroundColor: theme.backgroundElement }]}>
                <View style={{ flex: 1 }}>
                  <ThemedText type="smallBold">{p.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">{p.startDate} – {p.endDate}</ThemedText>
                </View>
                <View style={styles.periodRight}>
                  <ThemedText type="smallBold">{formatCurrency(Number(p.totalBase), country)}</ThemedText>
                  <View style={[styles.badge, { backgroundColor: p.status === 'paid' ? '#1B9C571A' : '#C9820A1A' }]}>
                    <ThemedText type="small" style={{ color: p.status === 'paid' ? '#1B9C57' : '#C9820A' }}>
                      {p.status === 'paid' ? t('owner.pay.paid') : t('owner.pay.draft')}
                    </ThemedText>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )}

        <Modal visible={createOpen} transparent animationType="slide" onRequestClose={() => setCreateOpen(false)}>
          <View style={styles.backdrop}>
            <ThemedView style={[styles.sheet, { backgroundColor: theme.background }]}>
              <ThemedText type="smallBold" style={{ fontSize: 16 }}>{t('owner.pay.newPeriod')}</ThemedText>
              <TextInput value={cName} onChangeText={setCName} placeholder={t('owner.pay.periodName')} placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]} />
              <View style={styles.inputRow}>
                <View style={styles.flex1}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.dateLabel}>{t('owner.pay.startDate')}</ThemedText>
                  <DateField value={cStart} onChange={setCStart} placeholder="—" />
                </View>
                <View style={styles.flex1}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.dateLabel}>{t('owner.pay.endDate')}</ThemedText>
                  <DateField value={cEnd} onChange={setCEnd} placeholder="—" />
                </View>
              </View>
              <TextInput value={cTip} onChangeText={setCTip} keyboardType="numeric" placeholder={t('owner.pay.tipPool')} placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]} />
              <View style={styles.sheetBtns}>
                <Pressable style={[styles.btn, { backgroundColor: theme.backgroundElement }]} onPress={() => setCreateOpen(false)}>
                  <ThemedText type="smallBold">{t('common.cancel')}</ThemedText>
                </Pressable>
                <Pressable style={[styles.btn, { backgroundColor: theme.text }]} disabled={busy} onPress={create}>
                  <ThemedText type="smallBold" style={{ color: theme.background }}>{t('owner.pay.create')}</ThemedText>
                </Pressable>
              </View>
            </ThemedView>
          </View>
        </Modal>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  flex1: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  loading: { marginTop: Spacing.five },
  scroll: { padding: Spacing.four, gap: Spacing.two },
  empty: { textAlign: 'center', marginTop: Spacing.five },
  card: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  tipInput: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 18, fontWeight: '700', textAlign: 'right' },
  typeRow: { flexDirection: 'row', gap: Spacing.two },
  typeChip: { flex: 1, alignItems: 'center', paddingVertical: Spacing.one, borderRadius: Spacing.two },
  inputRow: { flexDirection: 'row', gap: Spacing.two },
  inputCol: { flex: 1, gap: 2 },
  cellInput: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, fontSize: 16, textAlign: 'right' },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginTop: Spacing.two },
  btn: { flex: 1, alignItems: 'center', paddingVertical: Spacing.three, borderRadius: Spacing.three },
  periodRight: { alignItems: 'flex-end', gap: Spacing.one },
  badge: { borderRadius: Spacing.four, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  backdrop: { flex: 1, backgroundColor: '#00000066', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Spacing.four, borderTopRightRadius: Spacing.four, padding: Spacing.five, gap: Spacing.three },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  sheetBtns: { flexDirection: 'row', gap: Spacing.two },
  dateLabel: { marginBottom: 4 },
});
