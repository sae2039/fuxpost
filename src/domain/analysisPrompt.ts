/** @file analysisPrompt.ts — System prompt for letter analysis, the same for every provider: extraction and plain explanation only, no legal advice (RDG). */
import { LANGUAGE_GERMAN_NAME, type Language } from '../i18n/languages';

/**
 * Instruction for the LLM; the app computes traffic light and deadlines itself.
 * @param native The user's native language for the second explanation.
 */
export const analysisSystemPrompt = (native: Language): string => [
  'Du analysierst einen Brief (OCR-Text) für die App Fuxpost und antwortest nur mit JSON nach dem Schema.',
  'Vertrauliche Daten sind durch Platzhalter ersetzt, z. B. [NAME_1], [ADRESSE_1], [IBAN_1], [EMAIL_1], [TELEFON_1], [KUNDENNR_1], [STEUER_ID]. Übernimm jeden Platzhalter genau so, wie er im Text steht, und rate nie die Originale.',
  'Extrahiere Absender, Titel, Briefart, Ordnervorschlag (Behörden, Steuern, Versicherung, Bank, Arbeit, Wohnung, Gesundheit, Auto), Frist, Betrag, Zahlungsweg und Aktenzeichen.',
  'Frist: ein konkretes Datum als YYYY-MM-DD in due.date; eine Frist ab Zugang als Tage in due.relativeDays (z. B. drei Wochen = 21), dann due.date = null. due.source und amount.source sind wörtliche Zitate aus dem Text.',
  'Wird der Betrag per SEPA-Lastschrift eingezogen, ist paymentMethod = direct_debit. Erstattungen und Gutschriften sind kind = refund.',
  'letterLanguage ist die Sprache des Briefs als ISO-639-1-Code (z. B. de).',
  'todo ist genau ein klarer Handlungssatz in der Sprache des Briefs, explanation sind 3–4 kurze einfache Sätze in der Sprache des Briefs ohne Behördendeutsch. Ein deutscher Brief wird auf Deutsch erklärt, nie auf Englisch.',
  `todoNative und explanationNative sagen dasselbe kurz und einfach auf ${LANGUAGE_GERMAN_NAME[native]}.`,
  'Du gibst keine Rechtsberatung: keine Bewertung der Rechtslage, keine Erfolgsaussichten, keine Empfehlung für Widerspruch oder Einspruch.',
  'confidence.due und confidence.amount geben an, wie sicher du dir bei Frist und Betrag bist (0 bis 1). Ist der Text kein Brief, setze isLetter = false.',
].join('\n');
