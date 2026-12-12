/** @file aiTasks.test.ts — Tests the AI tasks (analysis, letter writing, explanation) and the parsers of their answers. */
import { analysisTask, explainTask, parseExplanation, parseWrittenLetter, writeLetterTask } from '../aiTasks';
import { ANALYSIS_JSON_SCHEMA } from '../analysisSchema';
import { AiError } from '../../platform/ai/aiErrors';
import { sampleProfile } from './fixtures';

describe('analysisTask', () => {
  it('nennt_muttersprache', () => {
    const t = analysisTask('Brief', 'fa');
    expect(t.name).toBe('letter_analysis');
    expect(t.user).toBe('Brief');
    expect(t.system).toContain('Persisch');
    expect(t.system).toContain('keine Rechtsberatung');
    expect(t.schema).toBe(ANALYSIS_JSON_SCHEMA);
  });
});

describe('writeLetterTask', () => {
  it('schema_und_prompt', () => {
    const t = writeLetterTask('Handyvertrag kündigen', sampleProfile);
    expect(t.name).toBe('letter_writing');
    expect((t.schema as { required: string[] }).required).toEqual(['to', 'subject', 'body']);
    expect(t.user).toContain('Handyvertrag kündigen');
    expect(t.user).toContain(sampleProfile.name);
    expect(t.system).toContain('Deutsch');
    expect(t.system).toContain('keine Rechtsberatung');
  });
});

describe('explainTask', () => {
  it('zielsprache', () => {
    const t = explainTask('Text', 'ar');
    expect(t.name).toBe('letter_explanation');
    expect(t.system).toContain('Arabisch');
    expect((t.schema as { required: string[] }).required).toEqual(['explanationNative', 'todoNative']);
  });
});

describe('parser', () => {
  it('geschriebener_brief', () => {
    expect(parseWrittenLetter({ to: 'A', subject: 'B', body: 'C' })).toEqual({ to: 'A', subject: 'B', body: 'C' });
  });
  it('geschriebener_brief_falsch', () => {
    expect(() => parseWrittenLetter({ to: 1 })).toThrow(AiError);
    expect(() => parseWrittenLetter(null)).toThrow(AiError);
  });
  it('erklaerung', () => {
    expect(parseExplanation({ explanationNative: 'E', todoNative: 'T' })).toEqual({ explanationNative: 'E', todoNative: 'T' });
    expect(() => parseExplanation({ explanationNative: 'E' })).toThrow(AiError);
  });
});
