import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth-context';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { getDateLocale } from '@/lib/i18n';
import { assignShift, getSchedule, removeEntry, updateEntry } from '@/lib/schedule';
import type { ScheduleData, ScheduleEntry, ScheduleShift } from '@/types/finance';

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function mondayOf(d: Date): Date {
  const x = new Date(d);
  const day = (x.getDay() + 6) % 7; // Mon=0
  x.setDate(x.getDate() - day);
  x.setHours(0, 0, 0, 0);
  return x;
}

export default function ScheduleScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId } = useCurrentStore();
  const { user } = useAuth();

  const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => fmt(new Date()));
  const [data, setData] = useState<ScheduleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalShift, setModalShift] = useState<ScheduleShift | null>(null);
  const [busy, setBusy] = useState(false);

  const DUTY_PRESETS = [t('sched.dutyKitchen'), t('sched.dutyFront'), t('sched.dutyMiddle')];

  const load = useCallback(async (sid: number, ws: Date) => {
    setData(await getSchedule(sid, fmt(ws), 7));
  }, []);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setLoading(false) only fires once the fetch settles, guarded by `cancelled`
    load(storeId, weekStart).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [storeId, weekStart, load]);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  }), [weekStart]);

  const entriesOn = useCallback(
    (date: string, shiftId: number) => (data?.entries ?? []).filter((e) => e.work_date.slice(0, 10) === date && e.shift_id === shiftId),
    [data],
  );

  async function changeWeek(delta: number) {
    const ws = new Date(weekStart);
    ws.setDate(ws.getDate() + delta * 7);
    setWeekStart(ws);
  }

  async function toggleEmployee(emp: { id: number; name: string; duty: string | null }) {
    if (!modalShift || storeId == null) return;
    setBusy(true);
    try {
      const existing = entriesOn(selectedDate, modalShift.id).find((e) => e.user_id === emp.id);
      if (existing) {
        await removeEntry(storeId, existing.id);
      } else {
        await assignShift(storeId, selectedDate, modalShift.id, emp.id);
      }
      await load(storeId, weekStart);
    } finally { setBusy(false); }
  }

  async function changeDuty(entry: ScheduleEntry, duty: string) {
    if (storeId == null) return;
    await updateEntry(storeId, entry.id, { duty });
    await load(storeId, weekStart);
  }

  async function toggleCheckin(entry: ScheduleEntry) {
    if (storeId == null) return;
    await updateEntry(storeId, entry.id, { checkedIn: !entry.checked_in_at });
    await load(storeId, weekStart);
  }

  async function shareSchedule() {
    if (!data) return;
    const storeName = user?.type === 'staff' ? user.storeName : '';
    const fullFmt = (d: Date) => new Intl.DateTimeFormat(getDateLocale(), { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
    const lines: string[] = [`📅 ${t('sched.shareHeader')}${storeName ? ` · ${storeName}` : ''}`, `${fullFmt(days[0])} – ${fullFmt(days[6])}`, ''];
    for (const d of days) {
      const ds = fmt(d);
      const dayEntries = (data.entries ?? []).filter((e) => e.work_date.slice(0, 10) === ds);
      if (dayEntries.length === 0) continue;
      lines.push(`▪️ ${fullFmt(d)}`);
      for (const shift of data.shifts) {
        const list = dayEntries.filter((e) => e.shift_id === shift.id);
        if (list.length === 0) continue;
        const time = `${shift.start_time?.slice(0, 5)}${shift.end_time ? `–${shift.end_time.slice(0, 5)}` : ''}`;
        const names = list.map((e) => `${e.user_name}${(e.duty ?? e.user_duty) ? `(${e.duty ?? e.user_duty})` : ''}`).join(', ');
        lines.push(`  ${shift.name} ${time}: ${names}`);
      }
      lines.push('');
    }
    try {
      await Share.share({ message: lines.join('\n').trim() });
    } catch {
      // ผู้ใช้กดยกเลิก — ไม่ต้องทำอะไร
    }
  }

  const weekdayShort = (d: Date) => new Intl.DateTimeFormat(getDateLocale(), { weekday: 'short' }).format(d);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
          </Pressable>
          <ThemedText type="smallBold">{t('sched.title')}</ThemedText>
          <Pressable onPress={shareSchedule} hitSlop={12}>
            <SymbolView name={{ ios: 'square.and.arrow.up', android: 'share', web: 'share' }} tintColor={theme.text} size={20} />
          </Pressable>
        </View>

        {/* week nav */}
        <View style={styles.weekNav}>
          <Pressable onPress={() => changeWeek(-1)} hitSlop={8}><ThemedText type="smallBold">‹</ThemedText></Pressable>
          <ThemedText type="small" themeColor="textSecondary">{fmt(days[0])} – {fmt(days[6])}</ThemedText>
          <Pressable onPress={() => changeWeek(1)} hitSlop={8}><ThemedText type="smallBold">›</ThemedText></Pressable>
        </View>

        {/* day chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
          {days.map((d) => {
            const ds = fmt(d);
            const active = ds === selectedDate;
            return (
              <Pressable key={ds} onPress={() => setSelectedDate(ds)}
                style={[styles.dayChip, { backgroundColor: active ? theme.text : theme.backgroundElement }]}>
                <ThemedText type="small" style={{ color: active ? theme.background : theme.textSecondary }}>{weekdayShort(d)}</ThemedText>
                <ThemedText type="smallBold" style={{ color: active ? theme.background : theme.text }}>{d.getDate()}</ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {(data?.shifts.length ?? 0) === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('sched.noShifts')}</ThemedText>
            ) : data!.shifts.map((shift) => {
              const list = entriesOn(selectedDate, shift.id);
              return (
                <View key={shift.id} style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.rowBetween}>
                    <View style={styles.shiftName}>
                      <View style={[styles.dot, { backgroundColor: shift.color || '#9ca3af' }]} />
                      <ThemedText type="smallBold">{shift.name}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {shift.start_time?.slice(0, 5)}{shift.end_time ? `–${shift.end_time.slice(0, 5)}` : ''}
                      </ThemedText>
                    </View>
                    <Pressable onPress={() => setModalShift(shift)}>
                      <ThemedText type="small" style={{ color: '#2563EB' }}>{t('sched.addStaff')}</ThemedText>
                    </Pressable>
                  </View>

                  {list.length === 0 ? (
                    <ThemedText type="small" themeColor="textSecondary">—</ThemedText>
                  ) : (
                    <View style={styles.staffWrap}>
                      {list.map((e) => (
                        <Pressable key={e.id} onPress={() => toggleCheckin(e)}
                          style={[styles.staffChip, { backgroundColor: e.checked_in_at ? '#1B9C571A' : theme.background }]}>
                          <ThemedText type="small" style={{ color: e.checked_in_at ? '#1B9C57' : theme.text }}>
                            {e.checked_in_at ? '✓ ' : ''}{e.user_name}{(e.duty ?? e.user_duty) ? ` · ${e.duty ?? e.user_duty}` : ''}
                          </ThemedText>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}

        {/* assign modal */}
        <Modal visible={!!modalShift} transparent animationType="slide" onRequestClose={() => setModalShift(null)}>
          <View style={styles.backdrop}>
            <ThemedView style={[styles.sheet, { backgroundColor: theme.background }]}>
              <ThemedText type="smallBold" style={{ fontSize: 16 }}>{modalShift?.name} · {selectedDate}</ThemedText>
              <ScrollView style={styles.modalList}>
                {(data?.employees.length ?? 0) === 0 ? (
                  <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('sched.noStaff')}</ThemedText>
                ) : data!.employees.map((emp) => {
                  const entry = modalShift ? entriesOn(selectedDate, modalShift.id).find((e) => e.user_id === emp.id) : undefined;
                  const selected = !!entry;
                  return (
                    <View key={emp.id}>
                      <Pressable onPress={() => toggleEmployee(emp)} disabled={busy}
                        style={[styles.empRow, { backgroundColor: selected ? theme.text : theme.backgroundElement }]}>
                        <ThemedText type="small" style={{ color: selected ? theme.background : theme.text }}>{emp.name}</ThemedText>
                        <ThemedText type="small" style={{ color: selected ? theme.background : theme.textSecondary }}>
                          {emp.duty ?? ''} {selected ? '✓' : ''}
                        </ThemedText>
                      </Pressable>
                      {selected && entry && (
                        <View style={styles.dutyRow}>
                          {DUTY_PRESETS.map((d) => (
                            <Pressable key={d} onPress={() => changeDuty(entry, entry.duty === d ? '' : d)}
                              style={[styles.dutyChip, { backgroundColor: entry.duty === d ? theme.text : theme.backgroundElement }]}>
                              <ThemedText type="small" style={{ color: entry.duty === d ? theme.background : theme.textSecondary }}>{d}</ThemedText>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>
              <Pressable style={[styles.closeBtn, { backgroundColor: theme.backgroundElement }]} onPress={() => setModalShift(null)}>
                <ThemedText type="smallBold">{t('sched.close')}</ThemedText>
              </Pressable>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  weekNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  dayRow: { gap: Spacing.two, paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  dayChip: { alignItems: 'center', gap: 2, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: Spacing.two, minWidth: 48 },
  loading: { marginTop: Spacing.five },
  scroll: { padding: Spacing.four, gap: Spacing.two },
  empty: { textAlign: 'center', marginTop: Spacing.four },
  card: { borderRadius: Spacing.three, padding: Spacing.three, gap: Spacing.two },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shiftName: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dot: { width: 10, height: 10, borderRadius: 5 },
  staffWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  staffChip: { borderRadius: Spacing.four, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  backdrop: { flex: 1, backgroundColor: '#00000066', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Spacing.four, borderTopRightRadius: Spacing.four, padding: Spacing.five, gap: Spacing.three, maxHeight: '80%' },
  modalList: { maxHeight: 380 },
  empRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: Spacing.three, borderRadius: Spacing.two, marginBottom: Spacing.one },
  dutyRow: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.two, paddingHorizontal: Spacing.two },
  dutyChip: { borderRadius: Spacing.four, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  closeBtn: { alignItems: 'center', paddingVertical: Spacing.three, borderRadius: Spacing.three },
});
