/** @file germanDate.test.ts — Tests parsing of dates typed as TT.MM.JJJJ (edit sheet, "Anderes Datum"). */
import { parseGermanDate } from '../dates';

describe('parseGermanDate', () => {
  it('reads valid dates as ISO', () => {
    expect(parseGermanDate('18.11.2026')).toBe('2026-11-18');
    expect(parseGermanDate(' 1.2.2027 ')).toBe('2027-02-01');
  });
  it('rejects impossible or malformed dates', () => {
    expect(parseGermanDate('31.02.2026')).toBeNull();
    expect(parseGermanDate('2026-11-18')).toBeNull();
    expect(parseGermanDate('')).toBeNull();
  });
});
