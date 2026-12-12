/** @file sampleLetter.ts — Built-in, clearly marked sample letter for trying the app without paper mail (spec O2). */
import type { Letter, Sender } from './types';
import { addDays, formatGerman, toIsoDate, weekdayShort } from './dates';

const SAMPLE_SENDER_ID = 'sample-sender';

/**
 * Creates the sample customs letter (car tax) with a deadline six days from today.
 * @param today Current date.
 */
export const createSampleLetter = (today: Date): { letter: Letter; sender: Sender } => {
  const due = addDays(today, 6);
  const dueText = formatGerman(due);
  const sender: Sender = {
    id: SAMPLE_SENDER_ID,
    name: 'Hauptzollamt Düsseldorf',
    shortName: 'HZA',
    address: 'Hauptzollamt Düsseldorf\nKraftfahrzeugsteuer\nPostfach 10 12 51\n40003 Düsseldorf',
    reference: 'KFZ 4711-26',
    defaultFolder: null,
  };
  const letter: Letter = {
    id: 'sample-letter',
    senderId: SAMPLE_SENDER_ID,
    title: 'Muster: Kfz-Steuer 2027',
    letterType: 'assessment',
    folder: 'Auto',
    receivedOn: toIsoDate(today),
    dueDate: toIsoDate(due),
    dueRelativeDays: null,
    dueSource: `bis zum ${dueText} zu entrichten`,
    amountValue: 187,
    amountCurrency: 'EUR',
    amountKind: 'to_pay',
    paymentMethod: 'transfer',
    amountSource: 'auf 187,00 EUR festgesetzt',
    iban: 'DE00 3000 0000 0000 4711 26',
    paymentReference: 'Kfz-Steuer KFZ 4711-26',
    reference: 'KFZ 4711-26',
    actionRequired: true,
    trafficLightManual: null,
    status: 'open',
    doneReason: null,
    verified: false,
    confidenceDue: 0.96,
    confidenceAmount: 0.99,
    originalText: `MUSTERBRIEF. Bescheid über die Festsetzung der Kraftfahrzeugsteuer. Für das Fahrzeug mit dem amtlichen Kennzeichen ME-AE 123 wird die Kraftfahrzeugsteuer für den Zeitraum 01.01.2027 bis 31.12.2027 auf 187,00 EUR festgesetzt. Der Betrag ist bis zum ${dueText} zu entrichten. Bei verspäteter Zahlung entstehen Säumniszuschläge nach § 240 AO. Gegen diesen Bescheid ist innerhalb eines Monats nach Bekanntgabe der Einspruch zulässig.`,
    todo: `187,00 € Kfz-Steuer bis ${weekdayShort(due)}, ${dueText.slice(0, 6)} überweisen.`,
    explanation: `Das Hauptzollamt hat die Kfz-Steuer für dein Auto für 2027 berechnet. Du musst 187,00 € bis zum ${dueText} selbst überweisen. Wenn du zu spät zahlst, kommen Säumniszuschläge dazu.`,
    letterLanguage: 'de',
    explanationNative: null,
    todoNative: null,
    nativeLanguage: null,
    isSample: true,
    aiAnalyzedAt: null,
    privacyModeActive: true,
  };
  return { letter, sender };
};
