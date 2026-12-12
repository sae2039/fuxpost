/** @file dates.test.ts — Tests for date helpers and German date formatting. */
import { formatGerman, weekdayShort, relativeDueText, parseIsoDate, toIsoDate, addDays, daysBetween } from '../dates';
import { day } from './fixtures';

describe('dates', () => {
  it('formats a date the German way', () => {
    expect(formatGerman(day(2026, 11, 18))).toBe('18.11.2026');
  });
  it('gives the short German weekday', () => {
    expect(weekdayShort(day(2026, 11, 18))).toBe('Mi.');
  });
  it('describes remaining days', () => {
    expect(relativeDueText(-2)).toBe('abgelaufen (2 T.)');
    expect(relativeDueText(0)).toBe('heute fällig');
    expect(relativeDueText(1)).toBe('morgen fällig');
    expect(relativeDueText(5)).toBe('noch 5 Tage');
  });
  it('round-trips ISO dates in local time', () => {
    expect(toIsoDate(parseIsoDate('2026-03-29'))).toBe('2026-03-29');
  });
  it('adds days and counts days across DST', () => {
    expect(toIsoDate(addDays(day(2026, 3, 28), 2))).toBe('2026-03-30');
    expect(daysBetween(day(2026, 3, 28), day(2026, 3, 30))).toBe(2);
  });
});
