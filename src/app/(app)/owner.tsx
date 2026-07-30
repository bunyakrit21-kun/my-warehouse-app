import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type OwnerLink = {
  icon: SymbolViewProps['name'];
  color: string;
  title: string;
  sub: string;
  route: string;
};

export default function OwnerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();

  const LINKS: OwnerLink[] = [
    { icon: { ios: 'building.columns.fill', android: 'account_balance', web: 'account_balance' }, color: '#2563EB', title: t('owner.accounting'), sub: t('owner.accountingSub'), route: '/accounting' },
    { icon: { ios: 'calendar.badge.clock', android: 'event_available', web: 'event_available' }, color: '#1B9C57', title: t('owner.closingHistory'), sub: t('owner.closingHistorySub'), route: '/closing-history' },
    { icon: { ios: 'banknote.fill', android: 'payments', web: 'payments' }, color: '#C9820A', title: t('owner.payroll'), sub: t('owner.payrollSub'), route: '/payroll' },
    { icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }, color: '#7C3AED', title: t('sched.title'), sub: t('sched.assignStaff'), route: '/schedule' },
  ];

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedText type="title" style={styles.title}>{t('owner.sectionTitle')}</ThemedText>

        <ScrollView contentContainerStyle={styles.list}>
          {LINKS.map((link) => (
            <Pressable
              key={link.route}
              style={[styles.row, { backgroundColor: theme.backgroundElement }]}
              onPress={() => router.push(link.route as never)}>
              <View style={[styles.iconWrap, { backgroundColor: `${link.color}1A` }]}>
                <SymbolView name={link.icon} tintColor={link.color} size={22} />
              </View>
              <View style={styles.rowBody}>
                <ThemedText type="smallBold">{link.title}</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">{link.sub}</ThemedText>
              </View>
              <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} tintColor={theme.textSecondary} size={16} />
            </Pressable>
          ))}
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: Spacing.four, gap: Spacing.three },
  title: { fontSize: 28, lineHeight: 34, paddingTop: Spacing.two },
  list: { gap: Spacing.two, paddingBottom: Spacing.five },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1, gap: 2 },
});
