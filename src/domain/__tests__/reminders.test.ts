/** @file reminders.test.ts — Tests for reminder times, push texts and the daily summary (spec H4, H7, P6). */
import { reminderSlots, quickReminder, pushText, dailySummary } from '../reminders';
import { makeLetter, day } from './fixtures';

const at = (y: number, m: number, d: number, h: number) => new Date(y, m - 1, d, h, 0, 0);
const all = { d7: true, d2: true, d0: true };

describe('reminderSlots', () => {
  it('plans 7 days, 2 days and the due day at 08:00', () => {
    expect(reminderSlots(day(2026, 11, 25), all, at(2026, 11, 15, 9))).toEqual([at(2026, 11, 18, 8), at(2026, 11, 23, 8), at(2026, 11, 25, 8)]);
  });
  it('past_slots_skipped', () => {
    expect(reminderSlots(day(2026, 11, 16), all, at(2026, 11, 15, 9))).toEqual([at(2026, 11, 16, 8)]);
    expect(reminderSlots(day(2026, 11, 15), all, at(2026, 11, 15, 9))).toEqual([]);
  });
  it('respects switched-off slots', () => {
    expect(reminderSlots(day(2026, 11, 25), { d7: false, d2: true, d0: false }, at(2026, 11, 15, 9))).toEqual([at(2026, 11, 23, 8)]);
  });
});

describe('quickReminder', () => {
  it('offers tomorrow, in 3 days and in 1 week at 08:00', () => {
    const now = at(2026, 11, 15, 9);
    expect(quickReminder('tomorrow', now)).toEqual(at(2026, 11, 16, 8));
    expect(quickReminder('in3days', now)).toEqual(at(2026, 11, 18, 8));
    expect(quickReminder('in1week', now)).toEqual(at(2026, 11, 22, 8));
  });
});

describe('pushText', () => {
  it('hides the amount on the lock screen when asked', () => {
    const text = pushText(makeLetter(), day(2026, 11, 18), day(2026, 11, 15), true);
    expect(text).toBe('Frist in 3 Tagen: Kfz-Steuer 2027');
  });
  it('shows the amount otherwise', () => {
    expect(pushText(makeLetter(), day(2026, 11, 18), day(2026, 11, 15), false)).toBe('Frist in 3 Tagen: Kfz-Steuer 2027 · 187,00 €');
  });
  it('says today on the due day', () => {
    expect(pushText(makeLetter(), day(2026, 11, 15), day(2026, 11, 15), true)).toBe('Frist heute: Kfz-Steuer 2027');
  });
});

describe('dailySummary', () => {
  it('counts open letters and those with a deadline', () => {
    const letters = [makeLetter(), makeLetter({ id: 'b' }), makeLetter({ id: 'c', dueDate: null }), makeLetter({ id: 'd', status: 'done' })];
    expect(dailySummary(letters)).toBe('3 Briefe offen, 2 mit Frist');
  });
  it('uses the singular for one letter', () => {
    expect(dailySummary([makeLetter()])).toBe('1 Brief offen, 1 mit Frist');
  });
});
