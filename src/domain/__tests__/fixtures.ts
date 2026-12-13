/** @file fixtures.ts — Test helpers that build domain objects with sensible defaults. */
import type { Letter, Sender, Profile } from '../types';

/**
 * Builds a letter for tests; any field can be overridden.
 * @param overrides Fields that differ from the default open invoice.
 */
export const makeLetter = (overrides: Partial<Letter> = {}): Letter => ({
  id: 'l1',
  senderId: 's1',
  title: 'Kfz-Steuer 2027',
  letterType: 'assessment',
  folder: 'Auto',
  receivedOn: '2026-11-12',
  dueDate: '2026-11-18',
  dueRelativeDays: null,
  dueSource: 'bis zum 18.11.2026 zu entrichten',
  amountValue: 187,
  amountCurrency: 'EUR',
  amountKind: 'to_pay',
  paymentMethod: 'transfer',
  amountSource: 'auf 187,00 EUR festgesetzt',
  iban: null,
  paymentReference: 'Kfz-Steuer KFZ 4711-26',
  reference: 'KFZ 4711-26',
  actionRequired: true,
  trafficLightManual: null,
  status: 'open',
  doneReason: null,
  verified: false,
  confidenceDue: 0.96,
  confidenceAmount: 0.99,
  originalText: 'Bescheid über die Festsetzung der Kraftfahrzeugsteuer.',
  todo: '187,00 € Kfz-Steuer bis Mi., 18.11. überweisen.',
  explanation: 'Das Hauptzollamt hat die Kfz-Steuer berechnet.',
  letterLanguage: 'de',
  explanationNative: null,
  todoNative: null,
  nativeLanguage: null,
  isSample: false,
  aiAnalyzedAt: null,
  privacyModeActive: true,
  ...overrides,
});

/**
 * Builds a sender for tests.
 * @param overrides Fields that differ from the default customs office.
 */
export const makeSender = (overrides: Partial<Sender> = {}): Sender => ({
  id: 's1',
  name: 'Hauptzollamt Düsseldorf',
  shortName: 'HZA',
  address: 'Hauptzollamt Düsseldorf\nKraftfahrzeugsteuer\nPostfach 10 12 51\n40003 Düsseldorf',
  reference: 'KFZ 4711-26',
  defaultFolder: null,
  ...overrides,
});

/** A filled-in profile for draft and DIN 5008 tests. */
export const sampleProfile: Profile = {
  firstName: 'Ali',
  lastName: 'E.',
  zip: '40822',
  place: 'Mettmann',
  name: 'Ali E.',
  street: 'Musterstraße 1',
  city: '40822 Mettmann',
  email: 'ali@example.de',
  phone: '0151 23456789',
};

/** A valid AI analysis like the customs letter in the spec (plain JSON, as the AI returns it). */
export const validAnalysis = (): Record<string, unknown> => ({
  isLetter: true,
  sender: { name: 'Hauptzollamt Düsseldorf', address: 'Hauptzollamt Düsseldorf\nPostfach 10 12 51\n40003 Düsseldorf' },
  title: 'Kfz-Steuer 2027',
  letterType: 'assessment',
  folderSuggestion: 'Auto',
  actionRequired: true,
  due: { date: '2026-11-18', relativeDays: null, source: 'bis zum 18.11.2026 zu entrichten' },
  amount: { value: 187, currency: 'EUR', kind: 'to_pay', paymentMethod: 'transfer', paymentReference: 'Kfz-Steuer KFZ 4711-26', source: 'auf 187,00 EUR festgesetzt' },
  reference: 'KFZ 4711-26',
  todo: '187 € Kfz-Steuer bis 18.11. überweisen.',
  explanation: 'Das Hauptzollamt hat die Kfz-Steuer berechnet.',
  letterLanguage: 'de',
  explanationNative: 'Das Hauptzollamt hat die Kfz-Steuer berechnet.',
  todoNative: '187 € Kfz-Steuer bis 18.11. überweisen.',
  confidence: { due: 0.96, amount: 0.99 },
});

/** A correct answer to the probe letter of "Verbindung testen" (42,10 € until 15.01.2027). */
export const probeAnswer = (): Record<string, unknown> => ({
  ...validAnalysis(),
  sender: { name: 'Stadtwerke Musterstadt GmbH', address: 'Hauptstraße 1, 12345 Musterstadt' },
  due: { date: '2027-01-15', relativeDays: null, source: 'bis zum 15.01.2027' },
  amount: { value: 42.1, currency: 'EUR', kind: 'to_pay', paymentMethod: 'transfer', paymentReference: '2026-0815', source: '42,10 €' },
});

/**
 * Creates a local date at midnight (month is 1-based).
 * @param y Year. @param m Month 1–12. @param d Day of month.
 */
export const day = (y: number, m: number, d: number): Date => new Date(y, m - 1, d);
