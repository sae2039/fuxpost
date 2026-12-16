/** @file translate.ts — Looks up a message key in the active language, falls back to German and fills in {variables}. */
import { de } from './de';
import type { Language } from './languages';

/** Every text key of the app (German is the source). */
export type MessageKey = keyof typeof de;

/**
 * Tells whether a text is a message key.
 * @param k Text to test.
 */
export const isMessageKey = (k: string): k is MessageKey => k in de;

/** A complete set of texts for one language. */
export type Dictionary = Record<MessageKey, string>;

/** Values put into {name} placeholders. */
export type MessageVars = Record<string, string | number>;

const dictionaries: Partial<Record<Language, Partial<Dictionary>>> = { de };

/**
 * Makes the texts of one language available (each language file registers itself).
 * @param l Language. @param d Its texts; missing keys fall back to German.
 */
export const registerDictionary = (l: Language, d: Partial<Dictionary>): void => {
  dictionaries[l] = d;
};

/**
 * Returns the text of a key in a language, with {variables} replaced.
 * @param l Language. @param key Message key. @param vars Placeholder values.
 */
export const translate = (l: Language, key: MessageKey, vars?: MessageVars): string => {
  const text = dictionaries[l]?.[key] ?? de[key];
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
};
