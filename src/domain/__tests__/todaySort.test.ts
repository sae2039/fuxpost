/** @file todaySort.test.ts — Tests for the "Heute zu tun" ordering and the hero card summary (spec H3). */
import { sortTodo, heroSummary } from '../todaySort';
import { makeLetter, day } from './fixtures';

const today = day(2026, 11, 15);
const letters = [
  makeLetter({ id: 'yellow', dueDate: '2026-12-01' }),
  makeLetter({ id: 'red2', dueDate: '2026-11-20' }),
  makeLetter({ id: 'red1', dueDate: '2026-11-18' }),
  makeLetter({ id: 'green', actionRequired: false, dueDate: null }),
  makeLetter({ id: 'doneRed', dueDate: '2026-11-16', status: 'done' }),
];

describe('sortTodo', () => {
  it('sorts red before yellow before green, then by earliest deadline, without done letters', () => {
    expect(sortTodo(letters, today).map((l) => l.id)).toEqual(['red1', 'red2', 'yellow', 'green']);
  });
});

describe('heroSummary', () => {
  it('counts open letters and finds the most urgent', () => {
    const s = heroSummary(letters, today);
    expect(s.openCount).toBe(4);
    expect(s.mostUrgentId).toBe('red1');
    expect(s.nextDue && s.nextDue.getDate()).toBe(18);
  });
  it('is empty when everything is done', () => {
    expect(heroSummary([makeLetter({ status: 'done' })], today)).toEqual({ openCount: 0, nextDue: null, mostUrgentId: null });
  });
});
