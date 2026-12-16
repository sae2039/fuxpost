/** @file i18n.ts — UI hooks for the active language: the language itself, the translate function and the writing direction. */
import { useCallback } from 'react';
import { useApp, useDeps } from '../state/AppContext';
import { contentDirection } from '../domain/letterDirection';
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

/** Writing direction and the matching physical edge of a text. */
type TextEdge = { writingDirection: 'ltr' | 'rtl'; textAlign: 'left' | 'right' };

const textEdge = (dir: 'ltr' | 'rtl'): TextEdge => ({ writingDirection: dir, textAlign: dir === 'rtl' ? 'right' : 'left' });

/**
 * Direction and edge of a shown text from its own letters (original text of a letter, explanation); without letters the app direction.
 * @param text The text. @param app Direction of the app language.
 */
export const contentEdge = (text: string, app: 'ltr' | 'rtl'): TextEdge => textEdge(contentDirection(text, app));

/** Keyboards whose content is a code, number, address or secret: such fields always read left to right. */
const TECHNICAL_KEYBOARDS = ['email-address', 'url', 'number-pad', 'decimal-pad', 'phone-pad', 'numeric', 'numbers-and-punctuation', 'visible-password'];

/**
 * Direction and edge of the text in an input: technical fields (keyboard, secret) and `fixedLtr` fields always read left to right,
 * an empty field follows the app language, a filled one the language of its own text.
 * @param value Current text. @param options `fixedLtr` and the field's keyboard type or secret flag.
 */
export const useInputDirection = (value: string, options: { fixedLtr?: boolean; keyboardType?: string; secureTextEntry?: boolean }): TextEdge => {
  const app = useDirection();
  const technical = options.fixedLtr ?? (options.secureTextEntry === true || TECHNICAL_KEYBOARDS.includes(options.keyboardType ?? ''));
  return technical ? textEdge('ltr') : contentEdge(value, app);
};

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
