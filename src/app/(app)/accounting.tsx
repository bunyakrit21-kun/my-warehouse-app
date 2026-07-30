import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useCurrentStore } from '@/hooks/use-current-store';
import { useTheme } from '@/hooks/use-theme';
import { createTransaction, getAccounts, getCategories, getTransactions } from '@/lib/accounting';
import { formatCurrency } from '@/lib/format';
import type { Account, LedgerTransaction, TransactionCategory } from '@/types/finance';

export default function AccountingScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { storeId } = useCurrentStore();
  const country = 'TH';

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<TransactionCategory[]>([]);
  const [txns, setTxns] = useState<LedgerTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [addType, setAddType] = useState<'income' | 'expense'>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async (sid: number) => {
    const [acc, cats, tx] = await Promise.all([getAccounts(sid), getCategories(sid), getTransactions(sid)]);
    setAccounts(acc);
    setCategories(cats);
    setTxns(tx);
  }, []);

  useEffect(() => {
    if (storeId == null) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- setLoading(false) only fires once the fetch settles, guarded by `cancelled`
    load(storeId).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [storeId, load]);

  const catsForType = categories.filter((c) => c.type === addType);

  async function submitAdd() {
    if (storeId == null) return;
    setErr('');
    const cash = accounts.find((a) => a.isDefaultCash) ?? accounts[0];
    if (!cash) return setErr(t('common.genericErrorMessage'));
    if (!amount || Number(amount) <= 0) return setErr(t('owner.acc.amount'));
    setBusy(true);
    try {
      await createTransaction({
        storeId, accountId: cash.id, type: addType, amount: Number(amount),
        categoryId: categoryId ?? catsForType[0]?.id ?? null, note: note || null,
      });
      setAddOpen(false); setAmount(''); setNote(''); setCategoryId(null);
      await load(storeId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t('common.genericErrorMessage'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
        <View style={styles.header}>
          {router.canGoBack() ? (
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} tintColor={theme.text} size={20} />
            </Pressable>
          ) : (
            <View style={{ width: 20 }} />
          )}
          <ThemedText type="smallBold">{t('owner.acc.title')}</ThemedText>
          <Pressable onPress={() => { setAddOpen(true); setAddType('expense'); setErr(''); }} hitSlop={12}>
            <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={theme.text} size={20} />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator style={styles.loading} color={theme.textSecondary} />
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {/* บัญชี/ยอดคงเหลือ */}
            {accounts.map((a) => (
              <View key={a.id} style={[styles.balanceCard, { backgroundColor: theme.backgroundElement }]}>
                <View>
                  <ThemedText type="small" themeColor="textSecondary">{a.name}</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">{t('owner.acc.balance')}</ThemedText>
                </View>
                <ThemedText type="smallBold" style={styles.balanceNum}>{formatCurrency(Number(a.currentBalance), country)}</ThemedText>
              </View>
            ))}

            <ThemedText type="smallBold" style={styles.sectionTitle}>{t('owner.acc.recent')}</ThemedText>
            {txns.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary" style={styles.empty}>{t('owner.acc.noTx')}</ThemedText>
            ) : (
              txns.map((tx) => {
                const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '';
                const color = tx.type === 'income' ? '#1B9C57' : tx.type === 'expense' ? '#D93025' : theme.text;
                return (
                  <View key={tx.id} style={[styles.txRow, { backgroundColor: theme.backgroundElement }]}>
                    <View style={styles.txInfo}>
                      <ThemedText type="smallBold" numberOfLines={1}>
                        {tx.categoryName ?? tx.note ?? (tx.source !== 'manual' ? t('owner.acc.autoNote') : '-')}
                      </ThemedText>
                      <ThemedText type="small" themeColor="textSecondary">
                        {tx.businessDate?.slice(0, 10)} · {tx.accountName ?? ''}
                      </ThemedText>
                    </View>
                    <ThemedText type="smallBold" style={{ color }}>{sign}{formatCurrency(Number(tx.amount), country)}</ThemedText>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}

        {/* เพิ่มรายการ manual */}
        <Modal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)}>
          <View style={styles.backdrop}>
            <ThemedView style={[styles.sheet, { backgroundColor: theme.background }]}>
              <ThemedText type="smallBold" style={styles.sheetTitle}>{t('owner.acc.add')}</ThemedText>
              <View style={styles.typeRow}>
                {(['expense', 'income'] as const).map((ty) => (
                  <Pressable key={ty} onPress={() => { setAddType(ty); setCategoryId(null); }}
                    style={[styles.typeChip, { backgroundColor: addType === ty ? theme.text : theme.backgroundElement }]}>
                    <ThemedText type="smallBold" style={{ color: addType === ty ? theme.background : theme.textSecondary }}>
                      {ty === 'income' ? t('owner.acc.income') : t('owner.acc.expense')}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
              <TextInput value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder={t('owner.acc.amount')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
                {catsForType.map((c) => (
                  <Pressable key={c.id} onPress={() => setCategoryId(c.id)}
                    style={[styles.catChip, { backgroundColor: categoryId === c.id ? theme.text : theme.backgroundElement }]}>
                    <ThemedText type="small" style={{ color: categoryId === c.id ? theme.background : theme.text }}>{c.name}</ThemedText>
                  </Pressable>
                ))}
              </ScrollView>
              <TextInput value={note} onChangeText={setNote} placeholder={t('owner.acc.note')}
                placeholderTextColor={theme.textSecondary}
                style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]} />
              {!!err && <ThemedText type="small" style={styles.error}>{err}</ThemedText>}
              <View style={styles.sheetBtns}>
                <Pressable style={[styles.btn, { backgroundColor: theme.backgroundElement }]} onPress={() => setAddOpen(false)}>
                  <ThemedText type="smallBold">{t('common.cancel')}</ThemedText>
                </Pressable>
                <Pressable style={[styles.btn, { backgroundColor: '#1B9C57' }]} onPress={submitAdd} disabled={busy}>
                  <ThemedText type="smallBold" style={{ color: '#FFFFFF' }}>{busy ? '…' : t('owner.acc.save')}</ThemedText>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  loading: { marginTop: Spacing.five },
  scroll: { padding: Spacing.four, gap: Spacing.two },
  balanceCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: Spacing.three, padding: Spacing.four },
  balanceNum: { fontSize: 22 },
  sectionTitle: { marginTop: Spacing.three, marginBottom: Spacing.one },
  empty: { textAlign: 'center', marginTop: Spacing.four },
  txRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two, borderRadius: Spacing.two, padding: Spacing.three },
  txInfo: { flex: 1, gap: 2 },
  backdrop: { flex: 1, backgroundColor: '#00000066', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: Spacing.four, borderTopRightRadius: Spacing.four, padding: Spacing.five, gap: Spacing.three },
  sheetTitle: { fontSize: 16 },
  typeRow: { flexDirection: 'row', gap: Spacing.two },
  typeChip: { flex: 1, alignItems: 'center', paddingVertical: Spacing.two, borderRadius: Spacing.two },
  input: { borderRadius: Spacing.two, paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, fontSize: 16 },
  catRow: { gap: Spacing.two, paddingVertical: Spacing.one },
  catChip: { borderRadius: Spacing.four, paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  error: { color: '#D93025' },
  sheetBtns: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.one },
  btn: { flex: 1, alignItems: 'center', paddingVertical: Spacing.three, borderRadius: Spacing.three },
});
