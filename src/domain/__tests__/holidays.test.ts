/** @file holidays.test.ts — Tests for German nationwide public holidays. */
import { easterSunday, isNationalHoliday } from '../holidays';
import { toIsoDate } from '../dates';
import { day } from './fixtures';

describe('holidays', () => {
  it('computes Easter Sunday', () => {
    expect(toIsoDate(easterSunday(2026))).toBe('2026-04-05');
    expect(toIsoDate(easterSunday(2027))).toBe('2027-03-28');
  });
  it('knows nationwide holidays', () => {
    [day(2026, 1, 1), day(2026, 4, 3), day(2026, 4, 6), day(2026, 5, 1), day(2026, 5, 14), day(2026, 5, 25), day(2026, 10, 3), day(2026, 12, 25), day(2026, 12, 26)]
      .forEach((d) => expect(isNationalHoliday(d)).toBe(true));
  });
  it('treats normal days as working days', () => {
    expect(isNationalHoliday(day(2026, 11, 18))).toBe(false);
  });
});
