/** @file draft.test.ts — Tests for rule-based letter drafts and the four rewrite styles (spec W6, W7). */
import { buildReplyDraft, buildNewDraft } from '../draft';
import { makeLetter, makeSender, sampleProfile } from './fixtures';

const letter = makeLetter();
const sender = makeSender();
const sentences = (body: string) => body.split(/[.!?](\s|$)/).filter((s) => s.trim().length > 3).length;

describe('buildReplyDraft', () => {
  it('writes an installment request with salutation, reference and signature name', () => {
    const d = buildReplyDraft(letter, sender, 'installments', { count: '3 Raten', start: 'Ab nächstem Monat' }, 'standard', sampleProfile);
    expect(d.to).toBe(sender.address);
    expect(d.subject).toContain('KFZ 4711-26');
    expect(d.body.startsWith('Sehr geehrte Damen und Herren,')).toBe(true);
    expect(d.body).toContain('3 Raten');
    expect(d.body.trimEnd().endsWith('Ali E.')).toBe(true);
  });
  it('is shorter in the shorter style', () => {
    const std = buildReplyDraft(letter, sender, 'installments', { count: '3 Raten', start: 'Sofort' }, 'standard', sampleProfile);
    const short = buildReplyDraft(letter, sender, 'installments', { count: '3 Raten', start: 'Sofort' }, 'shorter', sampleProfile);
    expect(sentences(short.body)).toBeLessThan(sentences(std.body));
  });
  it('thanks for the letter in the politer style', () => {
    const d = buildReplyDraft(letter, sender, 'question', {}, 'politer', sampleProfile);
    expect(d.body).toContain('vielen Dank für Ihr Schreiben vom 12.11.2026');
  });
  it('differs in the simpler style', () => {
    const std = buildReplyDraft(letter, sender, 'deferral', { until: '1 Monat' }, 'standard', sampleProfile);
    const simple = buildReplyDraft(letter, sender, 'deferral', { until: '1 Monat' }, 'simpler', sampleProfile);
    expect(simple.body).not.toBe(std.body);
  });
});

describe('buildNewDraft', () => {
  it('writes a cancellation with company and date', () => {
    const d = buildNewDraft('cancellation', 'Handyvertrag kündigen', { company: 'Mobilfunk GmbH', customerNo: '123', endDate: 'zum nächstmöglichen Termin' }, 'standard', sampleProfile);
    expect(d.to).toContain('Mobilfunk GmbH');
    expect(d.subject).toContain('Kündigung');
    expect(d.body).toContain('123');
    expect(d.body).toContain('schriftliche Bestätigung');
  });
  it('writes a free letter from the description', () => {
    const d = buildNewDraft('free', 'Ich bitte um Rückruf.', { recipient: 'Stadtwerke' }, 'standard', sampleProfile);
    expect(d.body).toContain('Ich bitte um Rückruf.');
  });
});
