/** @file thread.ts — Groups received letters and the app's replies into one chat-like thread (oldest first). */
import type { Letter } from './types';

/** The parts of a sent letter the thread needs (the stored SentDraft fits). */
type ThreadDraft = { id: string; letterId: string | null; to: string; subject: string; sentAt: string };

/** One bubble of a thread: a received letter (left) or a sent reply (right). */
export type ThreadEntry = { id: string; kind: 'received' | 'sent'; date: string; title: string; letterId: string | null; draftId: string | null };

/**
 * Lower-cases and collapses white space so spellings of the same text compare equal.
 * @param text Any text.
 */
const normalize = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Entry of a received letter.
 * @param l Letter.
 */
const receivedEntry = (l: Letter): ThreadEntry => ({ id: l.id, kind: 'received', date: l.receivedOn, title: l.title, letterId: l.id, draftId: null });

/**
 * Entry of a sent letter.
 * @param d Sent letter.
 */
const sentEntry = (d: ThreadDraft): ThreadEntry => ({ id: d.id, kind: 'sent', date: d.sentAt, title: d.subject, letterId: d.letterId, draftId: d.id });

/**
 * Sorts by time; at the same time a received letter comes before a reply.
 * @param entries Entries in any order.
 */
const chronological = (entries: ThreadEntry[]): ThreadEntry[] =>
  [...entries].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || (a.kind === b.kind ? 0 : a.kind === 'received' ? -1 : 1));

/**
 * True when two letters belong to one thread: same sender and the same reference number (a letter without one stands alone).
 * @param a Letter. @param b Letter.
 */
const sameThread = (a: Letter, b: Letter): boolean =>
  a.id === b.id || (a.reference !== null && b.reference !== null && a.senderId === b.senderId && normalize(a.reference) === normalize(b.reference));

/**
 * Thread of a received letter: all letters with the same sender and reference plus every reply to any of them.
 * @param input The open letter, all letters and all sent letters.
 */
export const buildThread = (input: { letter: Letter; letters: Letter[]; drafts: ThreadDraft[] }): ThreadEntry[] => {
  const members = input.letters.filter((l) => sameThread(input.letter, l));
  const ids = new Set([input.letter.id, ...members.map((l) => l.id)]);
  const replies = input.drafts.filter((d) => d.letterId !== null && ids.has(d.letterId));
  const own = members.some((l) => l.id === input.letter.id) ? members : [input.letter, ...members];
  return chronological([...own.map(receivedEntry), ...replies.map(sentEntry)]);
};

/**
 * Thread of a free letter (written without a received letter): all free letters to the same recipient plus received letters of a sender with that name.
 * @param input The open sent letter, all letters, all sent letters and sender names by id.
 */
export const buildFreeThread = (input: { draft: ThreadDraft; letters: Letter[]; drafts: ThreadDraft[]; senderNames?: Record<string, string> }): ThreadEntry[] => {
  const recipient = normalize(input.draft.to.split('\n')[0]);
  const names = input.senderNames ?? {};
  const sent = input.drafts.filter((d) => d.letterId === null && normalize(d.to.split('\n')[0]) === recipient);
  const received = input.letters.filter((l) => normalize(names[l.senderId] ?? '') === recipient);
  return chronological([...received.map(receivedEntry), ...sent.map(sentEntry)]);
};
