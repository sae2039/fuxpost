/** @file templates.ts — Reply options per letter type, their chip questions and the new-letter templates (spec W1–W3, W5). */
import type { LetterType } from './types';
import { translate, type MessageKey } from '../i18n/translate';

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
type Question = { id: string; label: string; labelKey: MessageKey; choices: string[] };

/** Templates for a new letter. */
export type NewTemplate = 'cancellation' | 'defect' | 'address_change' | 'power_of_attorney' | 'objection' | 'installments' | 'free';

/** One text field asked before a new letter is written. */
type Field = { id: string; label: string; labelKey: MessageKey; defaultValue: string; /** Message key of the default as shown; the German `defaultValue` is what goes into the letter. */ defaultKey?: MessageKey; /** Code-like value (number, date, reference): always read left to right. */ fixedLtr?: boolean };

/** Message keys of the reply options. */
export const REPLY_OPTION_KEY: Record<ReplyOption, MessageKey> = {
  installments: 'reply.installments',
  deferral: 'reply.deferral',
  question: 'reply.question',
  objection: 'reply.objection',
  already_paid: 'reply.alreadyPaid',
  adjust_installment: 'reply.adjustInstallment',
  return_hearing: 'reply.returnHearing',
  request_documents: 'reply.requestDocuments',
};

/** German labels of the reply options (what the letter text builder uses). */
export const REPLY_OPTION_LABEL = Object.fromEntries(Object.entries(REPLY_OPTION_KEY).map(([o, k]) => [o, translate('de', k)])) as Record<ReplyOption, string>;

/** Message keys of the new-letter templates. */
export const NEW_TEMPLATE_KEY: Record<NewTemplate, MessageKey> = {
  cancellation: 'template.cancellation',
  defect: 'template.defect',
  address_change: 'template.addressChange',
  power_of_attorney: 'template.powerOfAttorney',
  objection: 'template.objection',
  installments: 'template.installments',
  free: 'template.free',
};

/** German labels of the new-letter templates. */
export const NEW_TEMPLATE_LABEL = Object.fromEntries(Object.entries(NEW_TEMPLATE_KEY).map(([t, k]) => [t, translate('de', k)])) as Record<NewTemplate, string>;

/** The six directly startable templates in the "Schreiben" tab, in display order. */
export const START_TEMPLATES: NewTemplate[] = ['cancellation', 'defect', 'address_change', 'power_of_attorney', 'objection', 'installments'];

/** Message key of the fixed neutrality note under every template list (spec W2). */
export const NEUTRALITY_KEY: MessageKey = 'template.neutrality';

/** German neutrality note. */
export const NEUTRALITY_NOTE = translate('de', NEUTRALITY_KEY);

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
    { id: 'count', label: 'In wie vielen Raten?', labelKey: 'q.count', choices: ['2 Raten', '3 Raten', '4 Raten'] },
    { id: 'start', label: 'Ab wann?', labelKey: 'q.start', choices: ['Sofort', 'Ab nächstem Monat'] },
  ],
  deferral: [{ id: 'until', label: 'Wie lange Aufschub?', labelKey: 'q.until', choices: ['2 Wochen', '1 Monat', '3 Monate'] }],
  question: [{ id: 'topic', label: 'Worum geht die Frage?', labelKey: 'q.topic', choices: ['Betrag', 'Frist', 'Unterlagen'] }],
  objection: [{ id: 'reason', label: 'Was ist aus deiner Sicht falsch?', labelKey: 'q.reason', choices: ['Betrag', 'Zeitraum', 'Angaben zur Person'] }],
  already_paid: [{ id: 'paidOn', label: 'Wann hast du bezahlt?', labelKey: 'q.paidOn', choices: ['Diese Woche', 'Letzte Woche', 'Vor über 2 Wochen'] }],
  adjust_installment: [{ id: 'amount', label: 'Neuer Abschlag?', labelKey: 'q.amount', choices: ['Niedriger', 'Höher'] }],
  return_hearing: [{ id: 'statement', label: 'Angaben zur Sache?', labelKey: 'q.statement', choices: ['Keine Angaben zur Sache', 'Ich äußere mich später'] }],
  request_documents: [{ id: 'what', label: 'Was möchtest du anfordern?', labelKey: 'q.what', choices: ['Messfoto', 'Akteneinsicht'] }],
};

/** Up to three questions per new-letter template. */
export const NEW_TEMPLATE_FIELDS: Record<NewTemplate, Field[]> = {
  cancellation: [
    { id: 'company', label: 'Firma', labelKey: 'f.company', defaultValue: '' },
    { id: 'customerNo', label: 'Kundennummer', labelKey: 'f.customerNo', defaultValue: '', fixedLtr: true },
    { id: 'endDate', label: 'Kündigen zum', labelKey: 'f.endDate', defaultValue: 'zum nächstmöglichen Termin', defaultKey: 'f.nextPossible' },
  ],
  defect: [
    { id: 'recipient', label: 'Vermieter / Hausverwaltung', labelKey: 'f.landlord', defaultValue: '' },
    { id: 'defect', label: 'Was ist defekt?', labelKey: 'f.defect', defaultValue: '' },
    { id: 'since', label: 'Seit wann?', labelKey: 'f.since', defaultValue: '' },
  ],
  address_change: [
    { id: 'recipient', label: 'Empfänger', labelKey: 'f.recipient', defaultValue: '' },
    { id: 'newAddress', label: 'Neue Anschrift', labelKey: 'f.newAddress', defaultValue: '' },
    { id: 'from', label: 'Gültig ab', labelKey: 'f.validFrom', defaultValue: '', fixedLtr: true },
  ],
  power_of_attorney: [
    { id: 'person', label: 'Bevollmächtigte Person', labelKey: 'f.person', defaultValue: '' },
    { id: 'matter', label: 'Wofür?', labelKey: 'f.matter', defaultValue: '' },
  ],
  objection: [
    { id: 'recipient', label: 'Behörde / Firma', labelKey: 'f.authority', defaultValue: '' },
    { id: 'reference', label: 'Aktenzeichen', labelKey: 'f.fileNo', defaultValue: '', fixedLtr: true },
    { id: 'noticeDate', label: 'Bescheid vom', labelKey: 'f.noticeDate', defaultValue: '', fixedLtr: true },
  ],
  installments: [
    { id: 'recipient', label: 'Gläubiger', labelKey: 'f.creditor', defaultValue: '' },
    { id: 'reference', label: 'Kundennummer / Zeichen', labelKey: 'f.customerRef', defaultValue: '', fixedLtr: true },
    { id: 'rate', label: 'Monatliche Rate', labelKey: 'f.rate', defaultValue: '', fixedLtr: true },
  ],
  free: [{ id: 'recipient', label: 'Empfänger', labelKey: 'f.recipient', defaultValue: '' }],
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

/** Message keys of the answer chips; the chip shows the translation, the stored answer stays the German value. */
export const CHOICE_KEY: Record<string, MessageKey> = {
  '2 Raten': 'c.2Raten',
  '3 Raten': 'c.3Raten',
  '4 Raten': 'c.4Raten',
  'Sofort': 'c.sofort',
  'Ab nächstem Monat': 'c.naechsterMonat',
  '2 Wochen': 'c.2Wochen',
  '1 Monat': 'c.1Monat',
  '3 Monate': 'c.3Monate',
  'Betrag': 'c.betrag',
  'Frist': 'c.frist',
  'Unterlagen': 'c.unterlagen',
  'Zeitraum': 'c.zeitraum',
  'Angaben zur Person': 'c.angabenPerson',
  'Diese Woche': 'c.dieseWoche',
  'Letzte Woche': 'c.letzteWoche',
  'Vor über 2 Wochen': 'c.vorUeber2Wochen',
  'Niedriger': 'c.niedriger',
  'Höher': 'c.hoeher',
  'Keine Angaben zur Sache': 'c.keineAngaben',
  'Ich äußere mich später': 'c.spaeterAeussern',
  'Messfoto': 'c.messfoto',
  'Akteneinsicht': 'c.akteneinsicht',
};

/** Quick examples of the new-letter page: the German text goes to the AI and to the template detection, the key is what the chip shows. */
export const NEW_LETTER_EXAMPLES: { german: string; key: MessageKey }[] = [
  { german: 'Handyvertrag kündigen', key: 'ex.cancelPhone' },
  { german: 'Vermieter: Heizung kaputt', key: 'ex.heating' },
  { german: 'Neue Adresse mitteilen', key: 'ex.address' },
  { german: 'Vollmacht zum Abholen', key: 'ex.proxy' },
  { german: 'Fristwahrender Widerspruch', key: 'ex.objection' },
];
