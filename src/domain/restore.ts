/** @file restore.ts — Puts the real values back into the AI analysis after the redacted text came back with placeholders. */
import type { AnalysisResult } from './analysisSchema';
import { PLACEHOLDER_PATTERN } from './redaction';

/** Where an unknown placeholder was found: deadline fields, amount fields or any other text. */
type FieldGroup = 'due' | 'amount' | 'other';

/** A placeholder the AI returned that the app never created. */
type UnknownPlaceholder = { group: FieldGroup; token: string };

/**
 * Replaces every known placeholder in all text fields; unknown ones stay visible and are reported.
 * @param a Validated analysis. @param tokens Placeholder → original, kept on the device.
 */
export const restoreAnalysis = (a: AnalysisResult, tokens: Record<string, string>): { analysis: AnalysisResult; unknown: UnknownPlaceholder[] } => {
  const unknown: UnknownPlaceholder[] = [];
  /**
   * @param s Text with placeholders. @param group Field group for unknown ones.
   */
  const fill = (s: string, group: FieldGroup): string =>
    s.replace(PLACEHOLDER_PATTERN, (m) => {
      const original = tokens[m];
      if (original !== undefined) return original;
      unknown.push({ group, token: m });
      return m;
    });
  /** Same as fill for nullable fields. */
  const fillOrNull = (s: string | null, group: FieldGroup): string | null => (s === null ? null : fill(s, group));

  const analysis: AnalysisResult = {
    ...a,
    sender: { name: fill(a.sender.name, 'other'), address: fill(a.sender.address, 'other') },
    title: fill(a.title, 'other'),
    folderSuggestion: fill(a.folderSuggestion, 'other'),
    due: { ...a.due, source: fillOrNull(a.due.source, 'due') },
    amount: {
      ...a.amount,
      currency: fill(a.amount.currency, 'amount'),
      paymentReference: fillOrNull(a.amount.paymentReference, 'amount'),
      source: fillOrNull(a.amount.source, 'amount'),
    },
    reference: fillOrNull(a.reference, 'other'),
    todo: fill(a.todo, 'other'),
    explanation: fill(a.explanation, 'other'),
    explanationNative: fill(a.explanationNative, 'other'),
    todoNative: fill(a.todoNative, 'other'),
  };
  return { analysis, unknown };
};

/**
 * Puts the real values back into one text; unknown placeholders stay as they are.
 * @param s Text with placeholders. @param tokens Placeholder → original.
 */
export const restoreText = (s: string, tokens: Record<string, string>): string => s.replace(PLACEHOLDER_PATTERN, (m) => tokens[m] ?? m);
