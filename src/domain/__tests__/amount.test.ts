/** @file amount.test.ts — Tests for amount parsing/formatting and the double-payment guard (spec H2, H6). */
import { parseGermanAmount, formatEuro, paymentGuard } from '../amount';
import { makeLetter } from './fixtures';

describe('parseGermanAmount', () => {
  it('reads German amounts', () => {
    expect(parseGermanAmount('187,00')).toBe(187);
    expect(parseGermanAmount('1.234,56')).toBe(1234.56);
    expect(parseGermanAmount('12')).toBe(12);
    expect(parseGermanAmount(' 64,2 € ')).toBe(64.2);
  });
  it('rejects garbage', () => {
    expect(parseGermanAmount('abc')).toBeNull();
    expect(parseGermanAmount('')).toBeNull();
  });
});

describe('formatEuro', () => {
  it('formats with comma and thousands separator', () => {
    expect(formatEuro(64.2)).toBe('64,20 €');
    expect(formatEuro(1234.56)).toBe('1.234,56 €');
  });
});

describe('paymentGuard', () => {
  it('shows the debit banner for direct debit', () => {
    expect(paymentGuard(makeLetter({ paymentMethod: 'direct_debit' }))).toBe('debit_banner');
  });
  it('marks refunds', () => {
    expect(paymentGuard(makeLetter({ amountKind: 'refund', paymentMethod: 'none' }))).toBe('refund');
  });
  it('asks to pay for transfers', () => {
    expect(paymentGuard(makeLetter())).toBe('pay');
  });
  it('is none without an amount', () => {
    expect(paymentGuard(makeLetter({ amountKind: 'none', amountValue: null, paymentMethod: 'none' }))).toBe('none');
  });
});
