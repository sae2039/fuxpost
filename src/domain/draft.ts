/** @file draft.ts — Rule-based letter drafts for replies and new letters, with four rewrite styles (spec W6, W7). */
import type { Letter, Sender, Profile, DraftContent } from './types';
import type { ReplyOption, NewTemplate } from './templates';
import { formatGerman, parseIsoDate } from './dates';

/** Rewrite style buttons: Standard, Kürzer, Höflicher, Einfacher. */
export type DraftStyle = 'standard' | 'shorter' | 'politer' | 'simpler';

/** Core sentences and a simpler variant for one letter kind. */
type SentenceSet = { core: string[]; simple: string[]; subject: string; keepCase?: boolean };

/**
 * Sentences for a reply to a received letter.
 * @param l Letter. @param opt Reply option. @param a Chip answers.
 */
const replySentences = (l: Letter, opt: ReplyOption, a: Record<string, string>): SentenceSet => {
  /** Chip answer or its default. */
  const v = (id: string, fallback: string): string => a[id] ?? fallback;
  const ref = l.reference ? ` (${l.reference})` : '';
  const ofDate = `vom ${formatGerman(parseIsoDate(l.receivedOn))}${ref}`;
  const topic = a.topic ? ` zum Thema ${a.topic}` : '';
  const sets: Record<ReplyOption, SentenceSet> = {
    installments: {
      subject: 'Antrag auf Ratenzahlung',
      core: [`hiermit bitte ich zu Ihrem Schreiben ${ofDate} um Ratenzahlung.`, `Ich schlage vor, den Betrag in ${v('count', '3 Raten')} zu begleichen, beginnend ${v('start', 'sofort').toLowerCase()}.`, 'Bitte bestätigen Sie mir die Vereinbarung schriftlich.'],
      simple: [`ich möchte in ${v('count', '3 Raten')} zahlen.`, 'Bitte schreiben Sie mir, ob das geht.'],
    },
    deferral: {
      subject: 'Antrag auf Stundung',
      core: [`hiermit beantrage ich zu Ihrem Schreiben ${ofDate} eine Stundung um ${v('until', '1 Monat')}.`, 'Ich kann den Betrag derzeit nicht fristgerecht zahlen.', 'Bitte bestätigen Sie mir die Stundung schriftlich.'],
      simple: [`ich brauche ${v('until', '1 Monat')} mehr Zeit zum Zahlen.`, 'Bitte schreiben Sie mir, ob das geht.'],
    },
    question: {
      subject: 'Rückfrage zu Ihrem Schreiben',
      core: [`zu Ihrem Schreiben ${ofDate} habe ich eine Rückfrage${topic}.`, 'Bitte erläutern Sie mir den Sachverhalt.', 'Vielen Dank für eine kurze Rückmeldung.'],
      simple: ['ich habe eine Frage zu Ihrem Brief.', 'Bitte erklären Sie es mir.'],
    },
    objection: {
      subject: 'Widerspruch / Einspruch',
      core: [`gegen Ihr Schreiben ${ofDate} lege ich hiermit fristwahrend Widerspruch bzw. Einspruch ein.`, `Aus meiner Sicht ist folgender Punkt nicht zutreffend: ${v('reason', 'Betrag')}.`, 'Eine ausführliche Begründung reiche ich nach.'],
      simple: ['ich bin mit Ihrem Brief nicht einverstanden.', `Der Punkt ${v('reason', 'Betrag')} stimmt aus meiner Sicht nicht.`],
    },
    already_paid: {
      subject: 'Zahlung bereits erfolgt',
      core: [`zu Ihrem Schreiben ${ofDate} teile ich mit, dass die Zahlung bereits erfolgt ist (${v('paidOn', 'diese Woche')}).`, 'Bitte prüfen Sie den Zahlungseingang.', 'Weitere Mahngebühren bitte ich zu unterlassen.'],
      simple: ['ich habe schon bezahlt.', 'Bitte prüfen Sie das.'],
    },
    adjust_installment: {
      subject: 'Anpassung des Abschlags',
      core: [`zu Ihrem Schreiben ${ofDate} bitte ich um Anpassung des monatlichen Abschlags (${v('amount', 'niedriger')}).`, 'Bitte bestätigen Sie den neuen Abschlag schriftlich.'],
      simple: ['bitte ändern Sie meinen Abschlag.', 'Bitte schreiben Sie mir den neuen Betrag.'],
    },
    return_hearing: {
      subject: 'Rücksendung Anhörungsbogen',
      core: [`anbei sende ich den Anhörungsbogen zu Ihrem Schreiben ${ofDate} zurück.`, `${v('statement', 'Keine Angaben zur Sache')}.`, 'Angaben zur Person habe ich geprüft.'],
      simple: ['hier ist der ausgefüllte Bogen zurück.', `${v('statement', 'Keine Angaben zur Sache')}.`],
    },
    request_documents: {
      subject: 'Anforderung von Unterlagen',
      core: [`zu Ihrem Schreiben ${ofDate} bitte ich um Übersendung folgender Unterlagen: ${v('what', 'Messfoto')}.`, 'Vielen Dank im Voraus.'],
      simple: [`bitte schicken Sie mir: ${v('what', 'Messfoto')}.`, 'Danke.'],
    },
  };
  const set = sets[opt];
  return { ...set, subject: l.reference ? `${set.subject} – ${l.reference}` : set.subject };
};

/**
 * Sentences and recipient for a new letter.
 * @param t Template. @param description User description. @param a Field answers. @param p Profile.
 */
const newSentences = (t: NewTemplate, description: string, a: Record<string, string>, p: Profile): SentenceSet & { to: string } => {
  const v = (id: string, fallback: string) => (a[id] && a[id].trim()) || fallback;
  const sets: Record<NewTemplate, SentenceSet & { to: string }> = {
    cancellation: {
      to: v('company', 'Empfänger'),
      subject: `Kündigung${a.customerNo ? ` – Kundennummer ${a.customerNo}` : ''}`,
      core: [`hiermit kündige ich meinen Vertrag${a.customerNo ? ` mit der Kundennummer ${a.customerNo}` : ''} ${v('endDate', 'zum nächstmöglichen Termin')}.`, 'Bitte senden Sie mir eine schriftliche Bestätigung der Kündigung unter Angabe des Beendigungszeitpunkts.'],
      simple: [`ich kündige meinen Vertrag ${v('endDate', 'zum nächstmöglichen Termin')}.`, 'Bitte schicken Sie mir eine schriftliche Bestätigung.'],
    },
    defect: {
      to: v('recipient', 'Vermieter'),
      subject: 'Mängelanzeige',
      core: [`hiermit zeige ich folgenden Mangel in meiner Wohnung ${p.street} an: ${v('defect', description)}.`, `Der Mangel besteht seit ${v('since', 'kurzem')}.`, 'Bitte beseitigen Sie den Mangel zeitnah und teilen Sie mir einen Termin mit.'],
      simple: [`in meiner Wohnung ist etwas kaputt: ${v('defect', description)}.`, 'Bitte reparieren Sie es bald.'],
    },
    address_change: {
      to: v('recipient', 'Empfänger'),
      subject: 'Mitteilung meiner neuen Anschrift',
      core: [`hiermit teile ich Ihnen mit, dass sich meine Anschrift ab ${v('from', 'sofort')} ändert.`, `Meine neue Anschrift lautet: ${v('newAddress', '')}.`, 'Bitte passen Sie Ihre Unterlagen entsprechend an.'],
      simple: [`ich wohne ab ${v('from', 'sofort')} hier: ${v('newAddress', '')}.`, 'Bitte ändern Sie meine Adresse.'],
    },
    power_of_attorney: {
      to: 'Wen es betrifft',
      subject: 'Vollmacht',
      core: [`hiermit bevollmächtige ich ${v('person', '')}, mich in folgender Angelegenheit zu vertreten: ${v('matter', description)}.`, 'Diese Vollmacht gilt bis auf Widerruf.'],
      simple: [`${v('person', '')} darf das für mich erledigen: ${v('matter', description)}.`],
    },
    objection: {
      to: v('recipient', 'Empfänger'),
      subject: `Widerspruch${a.reference ? ` – ${a.reference}` : ''}`,
      core: [`gegen Ihren Bescheid vom ${v('noticeDate', '')}${a.reference ? ` (Aktenzeichen ${a.reference})` : ''} lege ich hiermit fristwahrend Widerspruch ein.`, 'Eine Begründung reiche ich nach.'],
      simple: ['ich bin mit Ihrem Bescheid nicht einverstanden.', 'Die Begründung schicke ich später.'],
    },
    installments: {
      to: v('recipient', 'Empfänger'),
      subject: `Vorschlag zur Ratenzahlung${a.reference ? ` – ${a.reference}` : ''}`,
      core: [`zu der offenen Forderung${a.reference ? ` (${a.reference})` : ''} schlage ich eine monatliche Ratenzahlung von ${v('rate', '')} vor.`, 'Bitte bestätigen Sie mir die Vereinbarung schriftlich.'],
      simple: [`ich möchte jeden Monat ${v('rate', '')} zahlen.`, 'Bitte schreiben Sie mir, ob das geht.'],
    },
    free: {
      to: v('recipient', 'Empfänger'),
      subject: 'Mein Anliegen',
      core: [description.trim() || 'ich wende mich mit einem Anliegen an Sie.', 'Bitte geben Sie mir eine kurze Rückmeldung.'],
      simple: [description.trim() || 'ich habe ein Anliegen.'],
      keepCase: true,
    },
  };
  return sets[t];
};

/**
 * Lowercases the first letter so a sentence can follow the salutation comma.
 * @param s Sentence.
 */
const lowerFirst = (s: string): string => (s ? s.charAt(0).toLowerCase() + s.slice(1) : s);

/**
 * Assembles salutation, styled text, closing and name.
 * @param set Sentences. @param style Rewrite style. @param p Profile. @param politeIntro Intro used by the politer style.
 */
const assemble = (set: SentenceSet, style: DraftStyle, p: Profile, politeIntro: string): string => {
  let sentences = style === 'simpler' ? set.simple : set.core;
  if (style === 'shorter') sentences = sentences.slice(0, 1);
  let text = sentences.join(' ');
  if (style === 'politer') text = `${politeIntro} ${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  const thanks = style === 'politer' ? '\n\nFür Ihre Unterstützung und Rückmeldung danke ich Ihnen im Voraus.' : '';
  const opening = set.keepCase && style !== 'politer' ? text : lowerFirst(text);
  return `Sehr geehrte Damen und Herren,\n\n${opening}${thanks}\n\nMit freundlichen Grüßen\n${p.name}`;
};

/**
 * Builds the draft for a reply to a received letter.
 * @param l Letter. @param s Sender (address becomes "An"). @param opt Reply option. @param answers Chip answers. @param style Style. @param p Profile.
 */
export const buildReplyDraft = (l: Letter, s: Sender, opt: ReplyOption, answers: Record<string, string>, style: DraftStyle, p: Profile): DraftContent => {
  const set = replySentences(l, opt, answers);
  const intro = `vielen Dank für Ihr Schreiben vom ${formatGerman(parseIsoDate(l.receivedOn))}.`;
  return { to: s.address, subject: set.subject, body: assemble(set, style, p, intro) };
};

/**
 * Builds the draft for a new letter from a template.
 * @param t Template. @param description User description. @param answers Field answers. @param style Style. @param p Profile.
 */
export const buildNewDraft = (t: NewTemplate, description: string, answers: Record<string, string>, style: DraftStyle, p: Profile): DraftContent => {
  const set = newSentences(t, description, answers, p);
  return { to: set.to, subject: set.subject, body: assemble(set, style, p, 'ich wende mich höflich mit folgendem Anliegen an Sie.') };
};
