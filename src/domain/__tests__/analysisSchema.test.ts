/** @file analysisSchema.test.ts — Tests for strict validation of the AI analysis JSON (spec Kap. 11). */
import { parseAnalysis, AnalysisValidationError, ANALYSIS_JSON_SCHEMA } from '../analysisSchema';
import { validAnalysis } from './fixtures';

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
  it('reads_letter_language_and_native_explanation', () => {
    const a = parseAnalysis({ ...validAnalysis(), letterLanguage: 'de', explanationNative: 'توضیح', todoNative: 'کار' });
    expect(a).toMatchObject({ letterLanguage: 'de', explanationNative: 'توضیح', todoNative: 'کار' });
  });
  it.each(['letterLanguage', 'explanationNative', 'todoNative'])('rejects_missing_%s', (field) => {
    const a: Record<string, unknown> = validAnalysis();
    delete a[field];
    expect(() => parseAnalysis(a)).toThrow(AnalysisValidationError);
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
