import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getDateLocale } from '@/lib/i18n';
import { useTheme } from '@/hooks/use-theme';

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

type DateFieldProps = {
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
  placeholder?: string;
};

/** ช่องวันที่แบบแตะเลือกจากปฏิทิน — ไม่ต้องพิมพ์เอง (pure RN ไม่พึ่ง native module) */
export function DateField({ value, onChange, placeholder }: DateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const initial = value ? new Date(`${value}T00:00:00`) : new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth()); // 0-11

  const monthLabel = new Intl.DateTimeFormat(getDateLocale(), { month: 'long', year: 'numeric' })
    .format(new Date(viewYear, viewMonth, 1));
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(getDateLocale(), { weekday: 'short' }).format(new Date(2024, 0, 7 + i)), // Sun..Sat
  );

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function shiftMonth(delta: number) {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewMonth(m);
    setViewYear(y);
  }

  function pick(day: number) {
    onChange(fmt(new Date(viewYear, viewMonth, day)));
    setOpen(false);
  }

  const displayLabel = value
    ? new Intl.DateTimeFormat(getDateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${value}T00:00:00`))
    : placeholder ?? '';

  return (
    <>
      <Pressable onPress={() => setOpen(true)} style={[styles.field, { backgroundColor: theme.backgroundElement }]}>
        <ThemedText type="small" style={value ? undefined : { color: theme.textSecondary }}>{displayLabel}</ThemedText>
        <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor={theme.textSecondary} size={16} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <ThemedView style={[styles.card, { backgroundColor: theme.background }]} onStartShouldSetResponder={() => true}>
            <View style={styles.navRow}>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={10} style={styles.navBtn}>
                <ThemedText type="smallBold">‹</ThemedText>
              </Pressable>
              <ThemedText type="smallBold">{monthLabel}</ThemedText>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={10} style={styles.navBtn}>
                <ThemedText type="smallBold">›</ThemedText>
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {weekdays.map((w) => (
                <ThemedText key={w} type="small" themeColor="textSecondary" style={styles.weekCell}>{w}</ThemedText>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((day, i) => {
                if (day == null) return <View key={`pad-${i}`} style={styles.cell} />;
                const ds = fmt(new Date(viewYear, viewMonth, day));
                const selected = ds === value;
                return (
                  <Pressable key={ds} onPress={() => pick(day)}
                    style={[styles.cell, styles.dayCell, selected && { backgroundColor: theme.text }]}>
                    <ThemedText type="small" style={selected ? { color: theme.background } : undefined}>{day}</ThemedText>
                  </Pressable>
                );
              })}
            </View>

            <Pressable onPress={() => { onChange(fmt(new Date())); setOpen(false); }} style={styles.todayBtn}>
              <ThemedText type="small" style={{ color: '#2563EB' }}>วันนี้</ThemedText>
            </Pressable>
          </ThemedView>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 8, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three },
  backdrop: { flex: 1, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  card: { width: '100%', maxWidth: 340, borderRadius: Spacing.four, padding: Spacing.four, gap: Spacing.three },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  weekRow: { flexDirection: 'row' },
  weekCell: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  dayCell: { borderRadius: 999 },
  todayBtn: { alignSelf: 'center', paddingVertical: Spacing.one },
});
