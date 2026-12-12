/** @file i18n.ts — UI hooks for the active language: the language itself, the translate function and the writing direction. */
import { useCallback } from 'react';
import { useApp, useDeps } from '../state/AppContext';
import { isRtl, resolveExplanationLanguage, resolveLanguage, type Language } from '../i18n/languages';
import { translate, type MessageKey, type MessageVars } from '../i18n/translate';
import { UserError } from '../domain/userError';
import { de } from '../i18n/de';
import '../i18n';

/** Translate function of the active language. */
type T =(key: MessageKey, vars?: MessageVars) => string;

/**
 * The active language: the user's choice, else the device language.
 */
export const useLanguage = (): Language => {
  const setting = useApp((s) => s.settings.language);
  const { locale } = useDeps();
  return resolveLanguage(setting, locale);
};

/**
 * The language letters are explained in (second explanation): own choice, else the active language.
 */
export const useExplanationLanguage = (): Language => {
  const explanation = useApp((s) => s.settings.explanationLanguage);
  const app = useApp((s) => s.settings.language);
  const { locale } = useDeps();
  return resolveExplanationLanguage(explanation, app, locale);
};

/**
 * Returns the translate function of the active language.
 */
export const useT = (): T => {
  const lang = useLanguage();
  return useCallback<T>((key, vars) => translate(lang, key, vars), [lang]);
};

/**
 * Writing direction of the active language for the root view of a page.
 */
export const useDirection = (): 'rtl' | 'ltr' => (isRtl(useLanguage()) ? 'rtl' : 'ltr');

/**
 * Tells whether a string is a known message key.
 * @param k Candidate key.
 */
const isMessageKey = (k: string): k is MessageKey => k in de;

/**
 * Returns a function that names a folder in the active language; own folders keep their name.
 */
export const useFolderLabel = (): ((folder: string) => string) => {
  const t = useT();
  return (folder) => {
    const key = `folder.${folder}`;
    return isMessageKey(key) ? t(key) : folder;
  };
};

/**
 * Returns a function that shows a stored text: a message key is translated, older plain texts stay as they are.
 */
export const useStoredText = (): ((stored: string) => string) => {
  const t = useT();
  return (stored) => (isMessageKey(stored) ? t(stored) : stored);
};

/**
 * Returns a function that turns any thrown value into a message in the active language.
 */
export const useErrorText = (): ((e: unknown) => string) => {
  const t = useT();
  return (e) => {
    if (e instanceof UserError) return t(e.key, e.vars);
    return e instanceof Error ? e.message : t('common.error');
  };
};
