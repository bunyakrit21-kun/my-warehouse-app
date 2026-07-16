import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatCurrency, formatDateShort } from '@/lib/format';
import { getMyData } from '@/lib/my';
import type { MyData, MyPayslip } from '@/types/finance';

export default function MyScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [data, setData] = useState<MyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'schedule' | 'pay'>('schedule');
  const [openSlip, setOpenSlip] = useState<MyPayslip | null>(null);
  const country = 'TH';

  useEffect(() => {
    let cancelled = false;
    getMyData()
      .then((d) => { if (!cancelled) setData(d); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const net = (p: MyPayslip) => Number(p.basePay) + Number(p.tipAmount);

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
          </Pressable>
          <ThemedText type="smallBold">{data?.name ? `${t('my.title')} · ${data.name}` : t('my.title')}</ThemedText>
          <View style={{ width: 20 }} />
        </View>

        <View style={styles.tabs}>
          <Pressable onPress={() => setTab('schedule')} style={[styles.tab, tab === 'schedule' && { backgroundColor: theme.text }]}>
            <ThemedText type="smallBold" style={{ color: tab === 'schedule' ? theme.background : theme.textSecondary }}>{t('my.tabSchedule')}</ThemedText>
          </Pressable>
          <Pressable onPress={() => setTab('pay')} style={[styles.tab, tab === 'pay' && { backgroundColor: theme.text }]}>
            <ThemedText type="smallBold" style={{ color: tab === 'pay' ? theme.background : theme.textSecondary }}>{t('my.tabPay')}</ThemedText>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {tab === 'schedule' ? (
              (data?.schedule.length ?? 0) === 0 ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('my.noSchedule')}</ThemedText>
              ) : (
                data!.schedule.map((s) => (
                  <View key={s.id} style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                    <View style={[styles.dot, { backgroundColor: s.color || '#9ca3af' }]} />
                    <View style={styles.rowInfo}>
                      <ThemedText type="smallBold">{formatDateShort(`${s.workDate}T00:00:00`)}</ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {s.shiftName} · {s.startTime}{s.endTime ? `–${s.endTime}` : ''}{s.duty ? ` · ${s.duty}` : ''}
                      </ThemedText>
                    </View>
                    <View style={[styles.badge, { backgroundColor: s.checkedInAt ? '#1B9C571A' : theme.background }]}>
                      <ThemedText type="small" style={{ color: s.checkedInAt ? '#1B9C57' : theme.textSecondary }}>
                        {s.checkedInAt ? t('my.checkedIn') : t('my.notCheckedIn')}
                      </ThemedText>
                    </View>
                  </View>
                ))
              )
            ) : (data?.payslips.length ?? 0) === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('my.noPayslips')}</ThemedText>
            ) : (
              data!.payslips.map((p) => (
                <Pressable key={p.id} onPress={() => setOpenSlip(p)} style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                  <View style={styles.rowInfo}>
                    <ThemedText type="smallBold">{p.periodName}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {p.startDate} – {p.endDate} · {p.payType === 'hourly' ? `${Number(p.hours)} ${t('my.hoursUnit')}` : t('my.payTypeMonthly')}
                    </ThemedText>
                  </View>
                  <View style={styles.payRight}>
                    <ThemedText type="smallBold">{formatCurrency(net(p), country)}</ThemedText>
                    <ThemedText type="small" style={{ color: '#1B9C57' }}>{t('my.tip')} {formatCurrency(Number(p.tipAmount), country)}</ThemedText>
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>
        )}

        {/* payslip detail */}
        <Modal visible={!!openSlip} transparent animationType="fade" onRequestClose={() => setOpenSlip(null)}>
          <View style={styles.backdrop}>
            <ThemedView style={[styles.slipCard, { backgroundColor: theme.background }]}>
              {openSlip && (
                <>
                  <View style={styles.slipHeader}>
                    <ThemedText type="smallBold" style={{ fontSize: 16 }}>{t('my.slipTitle')}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">{data?.name} · {openSlip.periodName}</ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">{openSlip.startDate} – {openSlip.endDate}</ThemedText>
                  </View>
                  <View style={styles.slipDivider} />
                  <SlipRow label={t('my.tabSchedule')} value={openSlip.payType === 'hourly' ? t('my.payTypeHourly') : t('my.payTypeMonthly')} />
                  {openSlip.payType === 'hourly' && (
                    <>
                      <SlipRow label={t('my.hoursLabel')} value={`${Number(openSlip.hours)} ${t('my.hoursUnit')}`} />
                      <SlipRow label={t('my.rateLabel')} value={formatCurrency(Number(openSlip.hourlyRate), country)} />
                    </>
                  )}
                  <SlipRow label={t('my.baseLabel')} value={formatCurrency(Number(openSlip.basePay), country)} />
                  <SlipRow label={t('my.tipLabel')} value={formatCurrency(Number(openSlip.tipAmount), country)} accent="#1B9C57" />
                  <View style={styles.slipDivider} />
                  <SlipRow label={t('my.netLabel')} value={formatCurrency(net(openSlip), country)} big />
                  <Pressable style={[styles.closeBtn, { backgroundColor: theme.text }]} onPress={() => setOpenSlip(null)}>
                    <ThemedText type="smallBold" style={{ color: theme.background }}>{t('my.close')}</ThemedText>
                  </Pressable>
                </>
              )}
            </ThemedView>
          </View>
        </Modal>
      </SafeAreaView>
    </ThemedView>
  );
}

function SlipRow({ label, value, accent, big }: { label: string; value: string; accent?: string; big?: boolean }) {
  return (
    <View style={styles.slipRow}>
      <ThemedText type={big ? 'smallBold' : 'small'} themeColor={big ? undefined : 'textSecondary'}>{label}</ThemedText>
      <ThemedText type="smallBold" style={{ color: accent, fontSize: big ? 18 : undefined }}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  tabs: { flexDirection: 'row', gap: Spacing.two, paddingHorizontal: Spacing.four, paddingBottom: Spacing.two },
  tab: { paddingHorizontal: Spacing.four, paddingVertical: Spacing.two, borderRadius: Spacing.two },
  loading: { marginTop: Spacing.five },
  scroll: { padding: Spacing.four, gap: Spacing.two },
  empty: { textAlign: 'center', marginTop: Spacing.five },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, borderRadius: Spacing.three, padding: Spacing.three },
  rowInfo: { flex: 1, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  badge: { borderRadius: Spacing.four, paddingHorizontal: Spacing.two, paddingVertical: 2 },
  payRight: { alignItems: 'flex-end', gap: 2 },
  backdrop: { flex: 1, backgroundColor: '#00000066', alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  slipCard: { width: '100%', maxWidth: 360, borderRadius: Spacing.four, padding: Spacing.five, gap: Spacing.two },
  slipHeader: { alignItems: 'center', gap: 2 },
  slipDivider: { height: StyleSheet.hairlineWidth, backgroundColor: '#8E8E9333', marginVertical: Spacing.one },
  slipRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: { marginTop: Spacing.three, borderRadius: Spacing.three, paddingVertical: Spacing.two, alignItems: 'center' },
});
