/** @file eventText.ts — Timeline events are stored as a message key plus values, so they show in the language of the app (A12). */
import { isMessageKey, translate, type MessageKey } from '../i18n/translate';
import { UserError } from './userError';
import type { Language } from '../i18n/languages';

/** Values of a stored event; the key decides which ones the text uses. */
type EventVars = Record<string, string | number>;

const SEPARATOR = '|';

/**
 * Builds the stored text of an event: the message key, and when there are values a separator and the values as JSON.
 * @param key Message key of the event text. @param vars Values for its placeholders.
 */
export const encodeEvent = (key: MessageKey, vars: EventVars = {}): string => (Object.keys(vars).length === 0 ? key : `${key}${SEPARATOR}${JSON.stringify(vars)}`);

/**
 * Shows a stored event in a language; old plain texts stay as they were saved.
 * @param stored Text from the database. @param lang Language of the app.
 */
export const decodeEvent = (stored: string, lang: Language): string => {
  const at = stored.indexOf(SEPARATOR);
  const key = at < 0 ? stored : stored.slice(0, at);
  if (!isMessageKey(key)) return stored;
  if (at < 0) return translate(lang, key);
  try {
    return translate(lang, key, withTranslatedKeys(JSON.parse(stored.slice(at + 1)) as EventVars, lang));
  } catch {
    return stored;
  }
};

/**
 * A value named `<name>Key` holds a message key: its text in the language joins the values as `<name>`.
 * @param vars Stored values. @param lang Language of the app.
 */
const withTranslatedKeys = (vars: EventVars, lang: Language): EventVars => {
  const out: EventVars = { ...vars };
  for (const [name, value] of Object.entries(vars)) {
    if (name.endsWith('Key') && typeof value === 'string' && isMessageKey(value)) out[name.slice(0, -3)] = translate(lang, value);
  }
  return out;
};

/**
 * Text to store for a failure: errors with a message key keep the key (shown in the language of the app later), others their own message.
 * @param e Thrown value. @param fallback Key used when the value is not an error.
 */
export const storedFailure = (e: unknown, fallback: MessageKey): string => {
  if (e instanceof UserError) return e.vars ? encodeEvent(e.key, e.vars) : e.key;
  return e instanceof Error ? e.message : fallback;
};
