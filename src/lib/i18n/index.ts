import * as Localization from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as SecureStore from 'expo-secure-store';

import en from './locales/en';
import th from './locales/th';
import vi from './locales/vi';
import zhHans from './locales/zh-Hans';
import zhHant from './locales/zh-Hant';

export const SUPPORTED_LANGUAGES = ['th', 'en', 'zh-Hant', 'zh-Hans', 'vi'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_NATIVE_NAMES: Record<SupportedLanguage, string> = {
  th: 'ไทย',
  en: 'English',
  'zh-Hant': '繁體中文',
  'zh-Hans': '简体中文',
  vi: 'Tiếng Việt',
};

// Maps our app language codes to full locale tags for Intl / toLocaleString formatting.
const DATE_LOCALE_TAGS: Record<SupportedLanguage, string> = {
  th: 'th-TH',
  en: 'en-US',
  'zh-Hant': 'zh-TW',
  'zh-Hans': 'zh-CN',
  vi: 'vi-VN',
};

const LANGUAGE_STORAGE_KEY = 'diam.language';

function isSupportedLanguage(value: string | null | undefined): value is SupportedLanguage {
  return !!value && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

function detectDeviceLanguage(): SupportedLanguage {
  for (const locale of Localization.getLocales()) {
    if (locale.languageCode === 'th') return 'th';
    if (locale.languageCode === 'vi') return 'vi';
    if (locale.languageCode === 'zh') {
      return locale.languageScriptCode === 'Hans' || locale.regionCode === 'CN' ? 'zh-Hans' : 'zh-Hant';
    }
    if (locale.languageCode === 'en') return 'en';
  }
  return 'th';
}

export async function getStoredLanguage(): Promise<SupportedLanguage | null> {
  try {
    const stored = await SecureStore.getItemAsync(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(stored) ? stored : null;
  } catch {
    // expo-secure-store has no web implementation; fall back to device detection there.
    return null;
  }
}

export async function setLanguage(language: SupportedLanguage) {
  try {
    await SecureStore.setItemAsync(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // expo-secure-store has no web implementation; the choice just won't persist across reloads there.
  }
  await i18n.changeLanguage(language);
}

export function getDateLocale(): string {
  const current = isSupportedLanguage(i18n.language) ? i18n.language : 'th';
  return DATE_LOCALE_TAGS[current];
}

let initPromise: Promise<void> | null = null;

export function initI18n(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const initialLanguage = (await getStoredLanguage()) ?? detectDeviceLanguage();

    await i18n.use(initReactI18next).init({
      resources: {
        th: { translation: th },
        en: { translation: en },
        'zh-Hant': { translation: zhHant },
        'zh-Hans': { translation: zhHans },
        vi: { translation: vi },
      },
      lng: initialLanguage,
      fallbackLng: 'th',
      interpolation: { escapeValue: false },
      returnObjects: true,
    });
  })();

  return initPromise;
}

export default i18n;
