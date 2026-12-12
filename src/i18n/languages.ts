/** @file languages.ts — The ten app languages, their names, writing direction and the choice of the active language. */

/** Supported app and native languages. */
export type Language = 'de' | 'en' | 'fa' | 'ar' | 'zh' | 'tr' | 'ru' | 'uk' | 'fr' | 'es';

/** All languages in display order. */
export const LANGUAGES: Language[] = ['de', 'en', 'fa', 'ar', 'zh', 'tr', 'ru', 'uk', 'fr', 'es'];

/** Name of each language in its own script (for the language picker). */
export const LANGUAGE_NATIVE_NAME: Record<Language, string> = {
  de: 'Deutsch',
  en: 'English',
  fa: 'فارسی',
  ar: 'العربية',
  zh: '中文',
  tr: 'Türkçe',
  ru: 'Русский',
  uk: 'Українська',
  fr: 'Français',
  es: 'Español',
};

/** German name of each language, used in prompts to the AI. */
export const LANGUAGE_GERMAN_NAME: Record<Language, string> = {
  de: 'Deutsch',
  en: 'Englisch',
  fa: 'Persisch',
  ar: 'Arabisch',
  zh: 'Chinesisch',
  tr: 'Türkisch',
  ru: 'Russisch',
  uk: 'Ukrainisch',
  fr: 'Französisch',
  es: 'Spanisch',
};

/**
 * True for languages written from right to left.
 * @param l Language.
 */
export const isRtl = (l: Language): boolean => l === 'fa' || l === 'ar';

/**
 * Tells whether a string is one of the supported languages.
 * @param s Candidate code.
 */
export const isLanguage = (s: string): s is Language => (LANGUAGES as string[]).includes(s);

/**
 * Maps a device locale ("fa-IR", "zh_Hans_CN") to a supported language; anything else becomes English.
 * @param locale Device locale.
 */
export const detectDeviceLanguage = (locale: string): Language => {
  const code = locale.split(/[-_]/)[0].toLowerCase();
  return isLanguage(code) ? code : 'en';
};

/**
 * The active language: the user's choice, else the device language.
 * @param setting Chosen language or null. @param deviceLocale Device locale.
 */
export const resolveLanguage = (setting: Language | null, deviceLocale: string): Language => setting ?? detectDeviceLanguage(deviceLocale);

/**
 * The language of the second explanation of a letter: the explicit choice, else the app language.
 * @param explanation Chosen explanation language or null. @param app Chosen app language or null. @param deviceLocale Device locale.
 */
export const resolveExplanationLanguage = (explanation: Language | null, app: Language | null, deviceLocale: string): Language => explanation ?? resolveLanguage(app, deviceLocale);
