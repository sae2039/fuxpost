/** @file templates.ts — Reply options per letter type, their chip questions and the new-letter templates (spec W1–W3, W5). */
import type { LetterType } from './types';

/** Reply paths offered on a letter card. */
export type ReplyOption =
  | 'installments'
  | 'deferral'
  | 'question'
  | 'objection'
  | 'already_paid'
  | 'adjust_installment'
  | 'return_hearing'
  | 'request_documents';

/** One chip question with fixed answers. */
type Question = { id: string; label: string; choices: string[] };

/** Templates for a new letter. */
export type NewTemplate = 'cancellation' | 'defect' | 'address_change' | 'power_of_attorney' | 'objection' | 'installments' | 'free';

/** One text field asked before a new letter is written. */
type Field = { id: string; label: string; defaultValue: string; /** Code-like value (number, date, reference): always read left to right. */ fixedLtr?: boolean };

/** German labels of the reply options. */
export const REPLY_OPTION_LABEL: Record<ReplyOption, string> = {
  installments: 'Ratenzahlung anfragen',
  deferral: 'Stundung beantragen',
  question: 'Rückfrage stellen',
  objection: 'Einspruch / Widerspruch',
  already_paid: 'Zahlung bereits erfolgt mitteilen',
  adjust_installment: 'Abschlag anpassen',
  return_hearing: 'Anhörungsbogen zurücksenden',
  request_documents: 'Messfoto / Unterlagen anfordern',
};

/** German labels of the new-letter templates. */
export const NEW_TEMPLATE_LABEL: Record<NewTemplate, string> = {
  cancellation: 'Kündigung',
  defect: 'Mangel melden',
  address_change: 'Adressänderung',
  power_of_attorney: 'Vollmacht',
  objection: 'Widerspruch / Einspruch',
  installments: 'Ratenzahlung',
  free: 'Freier Brief',
};

/** The six directly startable templates in the "Schreiben" tab, in display order. */
export const START_TEMPLATES: NewTemplate[] = ['cancellation', 'defect', 'address_change', 'power_of_attorney', 'objection', 'installments'];

/** Fixed neutrality note under every template list (spec W2). */
export const NEUTRALITY_NOTE = 'Vorlagen zum Auswählen – Fuxpost bewertet deinen Fall nicht.';

const OPTIONS_BY_TYPE: Record<LetterType, ReplyOption[]> = {
  invoice: ['installments', 'deferral', 'question', 'objection'],
  assessment: ['installments', 'deferral', 'question', 'objection'],
  reminder_notice: ['already_paid', 'installments', 'question'],
  hearing: ['return_hearing', 'request_documents'],
  contract: ['question'],
  appointment: ['question'],
  info: ['question'],
  advertising: ['question'],
};

/**
 * Returns the reply options that fit a letter type.
 * @param t Letter type.
 */
export const replyOptionsFor = (t: LetterType): ReplyOption[] => OPTIONS_BY_TYPE[t];

/** Chip questions per reply option (1–2 each). */
export const REPLY_QUESTIONS: Record<ReplyOption, Question[]> = {
  installments: [
    { id: 'count', label: 'In wie vielen Raten?', choices: ['2 Raten', '3 Raten', '4 Raten'] },
    { id: 'start', label: 'Ab wann?', choices: ['Sofort', 'Ab nächstem Monat'] },
  ],
  deferral: [{ id: 'until', label: 'Wie lange Aufschub?', choices: ['2 Wochen', '1 Monat', '3 Monate'] }],
  question: [{ id: 'topic', label: 'Worum geht die Frage?', choices: ['Betrag', 'Frist', 'Unterlagen'] }],
  objection: [{ id: 'reason', label: 'Was ist aus deiner Sicht falsch?', choices: ['Betrag', 'Zeitraum', 'Angaben zur Person'] }],
  already_paid: [{ id: 'paidOn', label: 'Wann hast du bezahlt?', choices: ['Diese Woche', 'Letzte Woche', 'Vor über 2 Wochen'] }],
  adjust_installment: [{ id: 'amount', label: 'Neuer Abschlag?', choices: ['Niedriger', 'Höher'] }],
  return_hearing: [{ id: 'statement', label: 'Angaben zur Sache?', choices: ['Keine Angaben zur Sache', 'Ich äußere mich später'] }],
  request_documents: [{ id: 'what', label: 'Was möchtest du anfordern?', choices: ['Messfoto', 'Akteneinsicht'] }],
};

/** Up to three questions per new-letter template. */
export const NEW_TEMPLATE_FIELDS: Record<NewTemplate, Field[]> = {
  cancellation: [
    { id: 'company', label: 'Firma', defaultValue: '' },
    { id: 'customerNo', label: 'Kundennummer', defaultValue: '', fixedLtr: true },
    { id: 'endDate', label: 'Kündigen zum', defaultValue: 'zum nächstmöglichen Termin' },
  ],
  defect: [
    { id: 'recipient', label: 'Vermieter / Hausverwaltung', defaultValue: '' },
    { id: 'defect', label: 'Was ist defekt?', defaultValue: '' },
    { id: 'since', label: 'Seit wann?', defaultValue: '' },
  ],
  address_change: [
    { id: 'recipient', label: 'Empfänger', defaultValue: '' },
    { id: 'newAddress', label: 'Neue Anschrift', defaultValue: '' },
    { id: 'from', label: 'Gültig ab', defaultValue: '', fixedLtr: true },
  ],
  power_of_attorney: [
    { id: 'person', label: 'Bevollmächtigte Person', defaultValue: '' },
    { id: 'matter', label: 'Wofür?', defaultValue: '' },
  ],
  objection: [
    { id: 'recipient', label: 'Behörde / Firma', defaultValue: '' },
    { id: 'reference', label: 'Aktenzeichen', defaultValue: '', fixedLtr: true },
    { id: 'noticeDate', label: 'Bescheid vom', defaultValue: '', fixedLtr: true },
  ],
  installments: [
    { id: 'recipient', label: 'Gläubiger', defaultValue: '' },
    { id: 'reference', label: 'Kundennummer / Zeichen', defaultValue: '', fixedLtr: true },
    { id: 'rate', label: 'Monatliche Rate', defaultValue: '', fixedLtr: true },
  ],
  free: [{ id: 'recipient', label: 'Empfänger', defaultValue: '' }],
};

const KEYWORDS: [NewTemplate, string[]][] = [
  ['cancellation', ['kündig', 'kuendig', 'beenden']],
  ['defect', ['defekt', 'kaputt', 'schimmel', 'mangel', 'heizung']],
  ['address_change', ['umzug', 'umgezogen', 'adresse', 'anschrift']],
  ['power_of_attorney', ['vollmacht', 'abholen', 'bevollmächtig']],
  ['objection', ['widerspruch', 'einspruch']],
  ['installments', ['rate', 'raten', 'teilzahlung']],
];

/**
 * Detects the template from a free description ("Handyvertrag kündigen" → cancellation).
 * @param description Text the user typed.
 */
export const detectTemplate = (description: string): NewTemplate => {
  const d = description.toLowerCase();
  return KEYWORDS.find(([, words]) => words.some((w) => d.includes(w)))?.[0] ?? 'free';
};
