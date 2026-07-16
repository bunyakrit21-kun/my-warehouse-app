import { SymbolView } from 'expo-symbols';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/lib/auth-context';
import { LANGUAGE_NATIVE_NAMES, SUPPORTED_LANGUAGES, setLanguage, type SupportedLanguage } from '@/lib/i18n';

export default function SettingsScreen() {
  const theme = useTheme();
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();

  const isStaff = user?.type === 'staff';

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ThemedText type="title" style={styles.title}>
          {t('settings.title')}
        </ThemedText>

        <View style={[styles.profileCard, { backgroundColor: theme.backgroundElement }]}>
          <View style={[styles.avatar, { backgroundColor: theme.text }]}>
            <ThemedText style={[styles.avatarLabel, { color: theme.background }]}>
              {user?.name?.[0] ?? '?'}
            </ThemedText>
          </View>
          <View style={styles.profileInfo}>
            <ThemedText type="smallBold">{user?.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {isStaff ? t('settings.roleStaff') : (user?.role ?? t('settings.roleAdminFallback'))}
            </ThemedText>
          </View>
        </View>

        <View style={[styles.infoCard, { backgroundColor: theme.backgroundElement }]}>
          <View style={styles.infoRow}>
            <SymbolView
              name={isStaff ? { ios: 'storefront', android: 'storefront', web: 'storefront' } : { ios: 'envelope', android: 'mail', web: 'mail' }}
              tintColor={theme.textSecondary}
              size={18}
            />
            <ThemedText type="small">
              {isStaff ? user.storeName : user?.email}
            </ThemedText>
          </View>
        </View>

        <View style={[styles.infoCard, { backgroundColor: theme.backgroundElement }]}>
          <ThemedText type="small" themeColor="textSecondary" style={styles.languageLabel}>
            {t('settings.languageTitle')}
          </ThemedText>
          <View style={styles.languageList}>
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = i18n.language === lang;
              return (
                <Pressable
                  key={lang}
                  onPress={() => setLanguage(lang as SupportedLanguage)}
                  style={[
                    styles.languageChip,
                    { backgroundColor: active ? theme.text : theme.background },
                  ]}>
                  <ThemedText type="small" style={active ? { color: theme.background } : undefined}>
                    {LANGUAGE_NATIVE_NAMES[lang]}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable style={[styles.logout, { backgroundColor: theme.text }]} onPress={logout}>
          <SymbolView
            name={{ ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' }}
            tintColor={theme.background}
            size={18}
          />
          <ThemedText style={[styles.logoutLabel, { color: theme.background }]}>{t('settings.logout')}</ThemedText>
        </Pressable>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    paddingTop: Spacing.two,
    marginBottom: Spacing.two,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLabel: {
    fontSize: 18,
    fontWeight: '800',
  },
  profileInfo: {
    gap: 2,
  },
  infoCard: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  languageLabel: {
    marginBottom: Spacing.two,
  },
  languageList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  languageChip: {
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    marginTop: Spacing.two,
  },
  logoutLabel: {
    fontWeight: '600',
  },
});
