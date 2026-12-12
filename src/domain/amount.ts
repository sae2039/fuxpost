/** @file amount.ts — German amount parsing/formatting and the double-payment guard (spec H2, H6). */
import type { Letter } from './types';

/** What the letter card shows about paying. */
export type PaymentGuard = 'debit_banner' | 'refund' | 'pay' | 'none';

/**
 * Parses an amount typed the German way ("1.234,56", "187,00 €") into a number.
 * @param s Raw user input.
 */
export const parseGermanAmount = (s: string): number | null => {
  const cleaned = s.replace(/[€\s]/g, '');
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned.replace(/\./g, '').replace(',', '.'));
};

/**
 * Formats a number as German euro amount ("1.234,56 €").
 * @param n Amount.
 */
export const formatEuro = (n: number): string => {
  const [int, dec] = n.toFixed(2).split('.');
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${dec} €`;
};

/**
 * Decides how payment is presented, so a direct debit or refund is never paid twice.
 * @param l Letter.
 */
export const paymentGuard = (l: Letter): PaymentGuard => {
  if (l.paymentMethod === 'direct_debit') return 'debit_banner';
  if (l.amountKind === 'refund') return 'refund';
  if (l.amountKind === 'to_pay' && l.paymentMethod === 'transfer' && l.amountValue) return 'pay';
  return 'none';
};
