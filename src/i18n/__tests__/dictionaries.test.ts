/** @file dictionaries.test.ts — Every language has every German key, no empty text and the same {placeholders}. */
import { de } from '../de';
import { DICTIONARIES } from '..';
import type { Language } from '../languages';
import { LETTER_LAYOUTS } from '../../domain/letterLayouts';

const placeholders = (s: string): string[] => (s.match(/\{\w+\}/g) ?? []).sort();

describe.each(Object.entries(DICTIONARIES).filter(([l]) => l !== 'de') as [Language, Record<string, string>][])('dictionary %s', (_lang, dict) => {
  it('has exactly the German keys', () => {
    expect(Object.keys(dict).sort()).toEqual(Object.keys(de).sort());
  });
  it('has no empty text', () => {
    expect(Object.entries(dict).filter(([, v]) => !v.trim()).map(([k]) => k)).toEqual([]);
  });
  it('keeps the placeholders', () => {
    const wrong = Object.keys(de).filter((k) => placeholders(dict[k] ?? '').join() !== placeholders(de[k as keyof typeof de]).join());
    expect(wrong).toEqual([]);
  });
});

describe.each(Object.entries(DICTIONARIES) as [Language, Record<string, string>][])('layout names %s', (_lang, dict) => {
  it('tells all twenty layouts apart', () => {
    const names = LETTER_LAYOUTS.map((l) => dict[`layout.${l}`]);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
});

describe('DICTIONARIES', () => {
  it('covers ten languages', () => {
    expect(Object.keys(DICTIONARIES).sort()).toEqual(['ar', 'de', 'en', 'es', 'fa', 'fr', 'ru', 'tr', 'uk', 'zh']);
  });
});
