/** @file analysisSchema.test.ts — Tests for strict validation of the AI analysis JSON (spec Kap. 11). */
import { parseAnalysis, AnalysisValidationError, ANALYSIS_JSON_SCHEMA } from '../analysisSchema';

/** A valid analysis like the customs letter in the spec. */
export const validAnalysis = () => ({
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
  confidence: { due: 0.96, amount: 0.99 },
});

describe('parseAnalysis', () => {
  it('accepts a valid analysis', () => {
    expect(parseAnalysis(validAnalysis()).title).toBe('Kfz-Steuer 2027');
  });
  it('rejects a missing title', () => {
    const a: Record<string, unknown> = validAnalysis();
    delete a.title;
    expect(() => parseAnalysis(a)).toThrow(AnalysisValidationError);
  });
  it('rejects an unknown letter type', () => {
    expect(() => parseAnalysis({ ...validAnalysis(), letterType: 'love_letter' })).toThrow(AnalysisValidationError);
  });
  it('rejects confidence outside 0..1', () => {
    expect(() => parseAnalysis({ ...validAnalysis(), confidence: { due: 1.5, amount: 0.5 } })).toThrow(AnalysisValidationError);
  });
  it('rejects a malformed date', () => {
    expect(() => parseAnalysis({ ...validAnalysis(), due: { date: '18.11.2026', relativeDays: null, source: null } })).toThrow(AnalysisValidationError);
  });
  it('rejects non-objects', () => {
    expect(() => parseAnalysis(null)).toThrow(AnalysisValidationError);
    expect(() => parseAnalysis('x')).toThrow(AnalysisValidationError);
  });
  it('accepts a non-letter with minimal content', () => {
    expect(parseAnalysis({ ...validAnalysis(), isLetter: false }).isLetter).toBe(false);
  });
});

describe('ANALYSIS_JSON_SCHEMA', () => {
  it('requires every top-level field and forbids extras', () => {
    expect(ANALYSIS_JSON_SCHEMA.additionalProperties).toBe(false);
    expect(ANALYSIS_JSON_SCHEMA.required).toEqual(Object.keys(validAnalysis()));
  });
});
