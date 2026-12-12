/** @file search.ts — Literal full-text search with snippets, quick filters and highlight ranges (spec A4, A5, A6). */
import type { Letter, Sender } from './types';
import { calcDueDate } from './dueDate';
import { calcTrafficLight } from './trafficLight';

const SNIPPET_RADIUS = 30;

/** One search hit; snippet is set only for hits in the original text. */
export type SearchHit = { letterId: string; snippet: string | null };

/** Quick filters of the archive. */
export type ArchiveFilters = { openOnly: boolean; withDue: boolean; withAmount: boolean; urgent: boolean };

/** A highlighted character range [start, end). */
export type TextRange = { start: number; end: number };

/**
 * Cuts a snippet around a hit in the original text ("…Fahrverbot von…").
 * @param text Original text. @param index Hit position. @param length Hit length.
 */
const snippetAround = (text: string, index: number, length: number): string => {
  const start = Math.max(0, index - SNIPPET_RADIUS);
  const end = Math.min(text.length, index + length + SNIPPET_RADIUS);
  return `${start > 0 ? '…' : ''}${text.slice(start, end).trim()}${end < text.length ? '…' : ''}`;
};

/**
 * Searches title, sender, folder, reference, explanation and original text literally (no regex).
 * @param letters All letters. @param senders All senders. @param query User input.
 */
export const searchLetters = (letters: Letter[], senders: Sender[], query: string): SearchHit[] => {
  const q = query.trim().toLowerCase();
  if (!q) return letters.map((l) => ({ letterId: l.id, snippet: null }));
  const senderName = new Map(senders.map((s) => [s.id, s.name]));
  const hits: SearchHit[] = [];
  letters.forEach((l) => {
    const meta = [l.title, senderName.get(l.senderId) ?? '', l.folder, l.reference ?? '', l.explanation].join(' ').toLowerCase();
    const inOriginal = l.originalText.toLowerCase().indexOf(q);
    if (inOriginal >= 0) hits.push({ letterId: l.id, snippet: snippetAround(l.originalText, inOriginal, q.length) });
    else if (meta.includes(q)) hits.push({ letterId: l.id, snippet: null });
  });
  return hits;
};

/**
 * Applies the combinable archive filters.
 * @param letters Letters to filter. @param f Active filters. @param today Current date.
 */
export const applyFilters = (letters: Letter[], f: ArchiveFilters, today: Date): Letter[] =>
  letters.filter((l) =>
    (!f.openOnly || l.status !== 'done') &&
    (!f.withDue || calcDueDate(l) !== null) &&
    (!f.withAmount || (l.amountValue ?? 0) > 0) &&
    (!f.urgent || calcTrafficLight(l, today) === 'red'));

/**
 * Finds all case-insensitive occurrences of the terms and merges overlapping ranges.
 * @param text Text to mark. @param terms Search words and quotes.
 */
export const highlightRanges = (text: string, terms: string[]): TextRange[] => {
  const lower = text.toLowerCase();
  const ranges: TextRange[] = [];
  terms.map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0).forEach((t) => {
    for (let i = lower.indexOf(t); i >= 0; i = lower.indexOf(t, i + t.length)) ranges.push({ start: i, end: i + t.length });
  });
  ranges.sort((a, b) => a.start - b.start);
  return ranges.reduce<TextRange[]>((merged, r) => {
    const last = merged[merged.length - 1];
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end);
    else merged.push({ ...r });
    return merged;
  }, []);
};
