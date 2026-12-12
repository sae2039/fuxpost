/** @file dueDate.test.ts — Tests for fixed and relative deadlines and legal hints (spec H1). */
import { calcDueDate, dueHints, receivedShortcut, validateReceivedOn } from '../dueDate';
import { toIsoDate } from '../dates';
import { day } from './fixtures';

describe('calcDueDate', () => {
  it('takes a fixed due date', () => {
    const due = calcDueDate({ dueDate: '2026-11-18', dueRelativeDays: null, receivedOn: '2026-11-12' });
    expect(due && toIsoDate(due)).toBe('2026-11-18');
  });
  it('computes a relative deadline from the receipt date', () => {
    const due = calcDueDate({ dueDate: null, dueRelativeDays: 21, receivedOn: '2026-11-13' });
    expect(due && toIsoDate(due)).toBe('2026-12-04');
  });
  it('returns null without any deadline', () => {
    expect(calcDueDate({ dueDate: null, dueRelativeDays: null, receivedOn: '2026-11-13' })).toBeNull();
  });
});

describe('receipt date', () => {
  it('future_receipt_rejected', () => {
    expect(validateReceivedOn('2026-11-20', day(2026, 11, 15))).toBe(false);
    expect(validateReceivedOn('2026-11-15', day(2026, 11, 15))).toBe(true);
    expect(validateReceivedOn('kaputt', day(2026, 11, 15))).toBe(false);
  });
  it('maps the shortcut buttons', () => {
    expect(receivedShortcut('today', day(2026, 11, 15))).toBe('2026-11-15');
    expect(receivedShortcut('yesterday', day(2026, 11, 15))).toBe('2026-11-14');
    expect(receivedShortcut('day_before', day(2026, 11, 15))).toBe('2026-11-13');
  });
});

describe('dueHints', () => {
  it('flags weekends and holidays', () => {
    expect(dueHints(day(2026, 11, 21), 'invoice', false).weekendOrHoliday).toBe(true);
    expect(dueHints(day(2026, 12, 25), 'invoice', false).weekendOrHoliday).toBe(true);
    expect(dueHints(day(2026, 11, 18), 'invoice', false).weekendOrHoliday).toBe(false);
  });
  it('mentions the 4-day delivery fiction only for relative official assessments', () => {
    expect(dueHints(day(2026, 11, 18), 'assessment', true).deliveryFiction).toBe(true);
    expect(dueHints(day(2026, 11, 18), 'assessment', false).deliveryFiction).toBe(false);
    expect(dueHints(day(2026, 11, 18), 'invoice', true).deliveryFiction).toBe(false);
  });
});
