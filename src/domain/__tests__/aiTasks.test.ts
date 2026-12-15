/** @file aiTasks.test.ts — Tests the AI tasks (analysis, letter writing, explanation) and the parsers of their answers. */
import { analysisTask, explainTask, parseExplanation, parseWrittenLetter, reviseLetterTask, writeLetterTask } from '../aiTasks';
import { toneInstruction } from '../tone';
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

describe('writeLetterTask mit Kontext', () => {
  it('schreibaufgabe_mit_kontext', () => {
    const t = writeLetterTask('Ich brauche mehr Zeit', sampleProfile, { letterTitle: 'Mahnung Strom', letterText: 'Zahlen Sie bis 15.01.2027' });
    expect(t.user).toContain('Mahnung Strom');
    expect(t.user).toContain('Zahlen Sie bis 15.01.2027');
    expect(t.user).toContain('Ich brauche mehr Zeit');
  });
  it('ohne_kontext_unveraendert', () => {
    expect(writeLetterTask('x', sampleProfile).user).not.toContain('Brief, auf den geantwortet wird');
  });
  it('eigener_text_beliebige_sprache', () => {
    const t = writeLetterTask('x', sampleProfile);
    expect(t.system).toContain('jeder Sprache');
    expect(t.system).toContain('immer auf Deutsch');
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

describe('Ton und Überarbeitung', () => {
  const draft = { to: 'Firma', subject: 'Frage', body: 'Hallo, ich hab ne Frage' };
  it('schreibaufgabe_mit_ton', () => {
    expect(writeLetterTask('x', sampleProfile, undefined, 'casual').system).toContain(toneInstruction('casual'));
    expect(writeLetterTask('x', sampleProfile).system).not.toContain(toneInstruction('casual'));
  });
  it('korrigieren_nennt_rechtschreibung_und_text', () => {
    const t = reviseLetterTask(draft, 'correct');
    expect(t.name).toBe('letter_revision');
    expect(t.system).toContain('Rechtschreibung');
    expect(t.user).toContain('Hallo, ich hab ne Frage');
    expect((t.schema as { required: string[] }).required).toEqual(['to', 'subject', 'body']);
  });
  it('ton_anpassen_nennt_ton', () => {
    expect(reviseLetterTask(draft, 'tone', 'polite').system).toContain(toneInstruction('polite'));
  });
});
