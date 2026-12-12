/** @file search.test.ts — Tests for full-text search, filters and highlight ranges (spec A4, A5, A6). */
import { searchLetters, applyFilters, highlightRanges } from '../search';
import { makeLetter, makeSender, day } from './fixtures';

const fine = makeLetter({
  id: 'fine',
  senderId: 's2',
  title: 'Anhörung: 31 km/h zu schnell',
  folder: 'Behörden',
  reference: 'Az. 2.31-118204/26',
  dueDate: null,
  dueRelativeDays: 21,
  receivedOn: '2026-11-13',
  amountKind: 'threatened',
  originalText: 'Vorgesehen sind eine Geldbuße von 260,00 EUR, 2 Punkte im Fahreignungsregister und ein Fahrverbot von einem Monat. Sie können sich äußern.',
});
const tax = makeLetter({ id: 'tax' });
const senders = [makeSender(), makeSender({ id: 's2', name: 'Kreis Mettmann – Bußgeldstelle' })];

describe('searchLetters', () => {
  it('finds a word in the middle of the original text with a snippet', () => {
    const hits = searchLetters([tax, fine], senders, 'fahrverbot');
    expect(hits).toHaveLength(1);
    expect(hits[0].letterId).toBe('fine');
    expect(hits[0].snippet).toMatch(/^…/);
    expect(hits[0].snippet).toContain('Fahrverbot');
  });
  it('finds sender name, reference and folder without snippet', () => {
    expect(searchLetters([tax, fine], senders, 'Bußgeldstelle').map((h) => h.letterId)).toEqual(['fine']);
    expect(searchLetters([tax, fine], senders, '4711').map((h) => h.letterId)).toEqual(['tax']);
    expect(searchLetters([tax, fine], senders, 'behörden')[0].snippet).toBeNull();
  });
  it('search_special_chars', () => {
    expect(() => searchLetters([tax, fine], senders, '(?+')).not.toThrow();
    expect(searchLetters([tax, fine], senders, '(?+')).toEqual([]);
  });
  it('returns everything for an empty query', () => {
    expect(searchLetters([tax, fine], senders, '  ')).toHaveLength(2);
  });
});

describe('applyFilters', () => {
  const none = { openOnly: false, withDue: false, withAmount: false, urgent: false };
  const today = day(2026, 11, 15);
  const done = makeLetter({ id: 'done', status: 'done' });
  const info = makeLetter({ id: 'info', actionRequired: false, dueDate: null, dueRelativeDays: null, amountValue: null, amountKind: 'none' });
  it('filters open, deadline, amount and urgent', () => {
    const list = [tax, done, info];
    expect(applyFilters(list, { ...none, openOnly: true }, today).map((l) => l.id)).toEqual(['tax', 'info']);
    expect(applyFilters(list, { ...none, withDue: true }, today).map((l) => l.id)).toEqual(['tax', 'done']);
    expect(applyFilters(list, { ...none, withAmount: true }, today).map((l) => l.id)).toEqual(['tax', 'done']);
    expect(applyFilters(list, { ...none, urgent: true }, today).map((l) => l.id)).toEqual(['tax', 'done']);
  });
});

describe('highlightRanges', () => {
  it('finds all case-insensitive occurrences', () => {
    expect(highlightRanges('bis zum 18.11.', ['18.11.'])).toEqual([{ start: 8, end: 14 }]);
    expect(highlightRanges('Aa aa', ['aa'])).toEqual([{ start: 0, end: 2 }, { start: 3, end: 5 }]);
  });
  it('merges overlaps and ignores empty terms', () => {
    expect(highlightRanges('abcdef', ['abc', 'bcd', ''])).toEqual([{ start: 0, end: 4 }]);
  });
});
