/** @file index.ts — Registers all ten languages once; import this module before translating outside German. */
import { de } from './de';
import { en } from './en';
import { fa } from './fa';
import { ar } from './ar';
import { zh } from './zh';
import { tr } from './tr';
import { ru } from './ru';
import { uk } from './uk';
import { fr } from './fr';
import { es } from './es';
import { registerDictionary, type Dictionary } from './translate';
import type { Language } from './languages';

/** Texts of every supported language. */
export const DICTIONARIES: Record<Language, Dictionary> = { de, en, fa, ar, zh, tr, ru, uk, fr, es };

for (const [lang, dict] of Object.entries(DICTIONARIES) as [Language, Dictionary][]) registerDictionary(lang, dict);
