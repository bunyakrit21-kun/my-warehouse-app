import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';

type Mode = 'admin' | 'staff';

type FormInputProps = React.ComponentProps<typeof TextInput> & {
  icon: SymbolViewProps['name'];
};

function FormInput({ icon, style, ...props }: FormInputProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View
      style={[
        styles.inputRow,
        { backgroundColor: theme.backgroundElement },
        isFocused && { borderColor: theme.text },
      ]}>
      <SymbolView name={icon} tintColor={theme.textSecondary} size={18} />
      <TextInput
        placeholderTextColor={theme.textSecondary}
        {...props}
        onFocus={(e) => {
          setIsFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setIsFocused(false);
          props.onBlur?.(e);
        }}
        style={[styles.input, { color: theme.text }, style]}
      />
    </View>
  );
}

export default function LoginScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { loginAdmin, loginStaff } = useAuth();
  const [mode, setMode] = useState<Mode>('admin');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [pin, setPin] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setError(null);
    setIsSubmitting(true);
    try {
      if (mode === 'admin') {
        await loginAdmin({ email, password });
      } else {
        await loginStaff({ storeName, pin });
      }
    } catch {
      setError(t('login.loginFailed'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <SafeAreaView style={styles.card}>
            <View style={[styles.logo, { backgroundColor: theme.text }]}>
              <ThemedText style={[styles.logoLabel, { color: theme.background }]}>D</ThemedText>
            </View>
            <ThemedText type="title" style={styles.title}>
              DiaM
            </ThemedText>
            <ThemedText type="subtitle" style={styles.subtitle}>
              {t('login.title')}
            </ThemedText>

            <ThemedView type="backgroundElement" style={styles.segmented}>
              <Pressable
                style={[
                  styles.segment,
                  mode === 'admin' && [styles.segmentActive, { backgroundColor: theme.background }],
                ]}
                onPress={() => setMode('admin')}>
                <ThemedText type={mode === 'admin' ? 'smallBold' : 'small'}>{t('login.roleAdmin')}</ThemedText>
              </Pressable>
              <Pressable
                style={[
                  styles.segment,
                  mode === 'staff' && [styles.segmentActive, { backgroundColor: theme.background }],
                ]}
                onPress={() => setMode('staff')}>
                <ThemedText type={mode === 'staff' ? 'smallBold' : 'small'}>{t('login.roleStaff')}</ThemedText>
              </Pressable>
            </ThemedView>

            {mode === 'admin' ? (
              <ThemedView style={styles.form}>
                <FormInput
                  icon={{ ios: 'envelope', android: 'mail', web: 'mail' }}
                  placeholder={t('login.emailPlaceholder')}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
                <FormInput
                  icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
                  placeholder={t('login.passwordPlaceholder')}
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </ThemedView>
            ) : (
              <ThemedView style={styles.form}>
                <FormInput
                  icon={{ ios: 'storefront', android: 'storefront', web: 'storefront' }}
                  placeholder={t('login.storeNamePlaceholder')}
                  autoCapitalize="none"
                  value={storeName}
                  onChangeText={setStoreName}
                />
                <FormInput
                  icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
                  placeholder={t('login.pinPlaceholder')}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                  value={pin}
                  onChangeText={setPin}
                />
              </ThemedView>
            )}

            {error && (
              <ThemedText themeColor="text" style={styles.error}>
                {error}
              </ThemedText>
            )}

            <Pressable
              style={[styles.submit, { backgroundColor: theme.text }]}
              onPress={handleSubmit}
              disabled={isSubmitting}>
              {isSubmitting ? (
                <ActivityIndicator color={theme.background} />
              ) : (
                <ThemedText style={[styles.submitLabel, { color: theme.background }]}>
                  {t('login.title')}
                </ThemedText>
              )}
            </Pressable>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: Spacing.three,
  },
  logo: {
    width: 48,
    height: 48,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  logoLabel: {
    fontSize: 20,
    fontWeight: '800',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: Spacing.two,
    padding: Spacing.half,
  },
  segment: {
    flex: 1,
    paddingVertical: Spacing.two,
    alignItems: 'center',
    borderRadius: Spacing.two,
  },
  segmentActive: {
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  form: {
    gap: Spacing.three,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1.5,
    borderColor: 'transparent',
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  input: {
    flex: 1,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  error: {
    color: '#D93025',
    textAlign: 'center',
  },
  submit: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    marginTop: Spacing.two,
  },
  submitLabel: {
    fontWeight: '600',
  },
});
