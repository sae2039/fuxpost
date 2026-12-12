/** @file todaySort.ts — Ordering of the "Heute zu tun" list and the hero card numbers (spec H3, E5). */
import type { Letter, TrafficLight } from './types';
import { calcTrafficLight } from './trafficLight';
import { calcDueDate } from './dueDate';

const RANK: Record<TrafficLight, number> = { red: 0, yellow: 1, green: 2 };

/**
 * Tells whether a letter still needs attention (not done).
 * @param l Letter.
 */
export const isOpen = (l: Letter): boolean => l.status !== 'done';

/**
 * Sort key for a deadline; letters without deadline go last.
 * @param l Letter.
 */
const dueKey = (l: Letter): number => calcDueDate(l)?.getTime() ?? Number.POSITIVE_INFINITY;

/**
 * Returns the open letters sorted red → yellow → green, then by earliest deadline.
 * @param letters All letters. @param today Current date.
 */
export const sortTodo = (letters: Letter[], today: Date): Letter[] =>
  letters
    .filter(isOpen)
    .map((l) => ({ l, rank: RANK[calcTrafficLight(l, today)], due: dueKey(l) }))
    .sort((a, b) => a.rank - b.rank || a.due - b.due)
    .map((x) => x.l);

/**
 * Computes the hero card: number of open letters, next deadline, most urgent letter.
 * @param letters All letters. @param today Current date.
 */
export const heroSummary = (letters: Letter[], today: Date): { openCount: number; nextDue: Date | null; mostUrgentId: string | null } => {
  const sorted = sortTodo(letters, today);
  const dues = sorted.map(calcDueDate).filter((d): d is Date => d !== null).sort((a, b) => a.getTime() - b.getTime());
  return { openCount: sorted.length, nextDue: dues[0] ?? null, mostUrgentId: sorted[0]?.id ?? null };
};
