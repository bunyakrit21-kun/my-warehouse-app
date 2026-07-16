import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinPad } from '@/components/pin-pad';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { verifyEmployeePin, type VerifiedEmployee } from '@/lib/employees';

type PinConfirmModalProps = {
  storeId: number;
  title: string;
  description: string;
  destructive?: boolean;
  onCancel: () => void;
  onVerified: (employee: VerifiedEmployee) => void;
};

export function PinConfirmModal({
  storeId,
  title,
  description,
  destructive,
  onCancel,
  onVerified,
}: PinConfirmModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);

  async function handleComplete(value: string) {
    setIsVerifying(true);
    try {
      const employee = await verifyEmployeePin(value, storeId);
      onVerified(employee);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.pinInvalid'));
      setPin('');
    } finally {
      setIsVerifying(false);
    }
  }

  const accentColor = destructive ? '#D93025' : theme.text;

  return (
    <Modal visible animationType="fade" transparent onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <ThemedView style={styles.card}>
          <SafeAreaView>
            <View style={[styles.icon, { backgroundColor: `${accentColor}1A` }]}>
              <SymbolView
                name={{ ios: 'exclamationmark.circle', android: 'error', web: 'error' }}
                tintColor={accentColor}
                size={22}
              />
            </View>
            <ThemedText type="smallBold" style={styles.title}>
              {title}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.description}>
              {description}
            </ThemedText>

            <View style={styles.pinPad}>
              {isVerifying ? (
                <ActivityIndicator color={theme.textSecondary} style={styles.loading} />
              ) : (
                <PinPad
                  value={pin}
                  onChange={(v) => {
                    setPin(v);
                    setError('');
                  }}
                  onComplete={handleComplete}
                  error={!!error}
                />
              )}
              {!!error && (
                <ThemedText type="small" style={styles.error}>
                  {error}
                </ThemedText>
              )}
            </View>

            <Pressable
              style={[styles.cancel, { backgroundColor: theme.backgroundElement }]}
              onPress={onCancel}>
              <ThemedText type="smallBold">{t('common.cancel')}</ThemedText>
            </Pressable>
          </SafeAreaView>
        </ThemedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#00000066',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderRadius: Spacing.four,
    padding: Spacing.five,
    alignItems: 'center',
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  title: {
    fontSize: 16,
  },
  description: {
    textAlign: 'center',
    marginTop: Spacing.one,
    marginBottom: Spacing.four,
  },
  pinPad: {
    alignItems: 'center',
    minHeight: 220,
    justifyContent: 'center',
  },
  loading: {
    marginVertical: Spacing.five,
  },
  error: {
    color: '#D93025',
    marginTop: Spacing.two,
  },
  cancel: {
    marginTop: Spacing.four,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.five,
  },
});
