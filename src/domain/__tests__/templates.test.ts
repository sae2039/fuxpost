/** @file templates.test.ts — Tests for reply options per letter type and template detection (spec W1, W2, W3, W5). */
import { replyOptionsFor, REPLY_QUESTIONS, detectTemplate, NEW_TEMPLATE_FIELDS, REPLY_OPTION_LABEL, NEW_TEMPLATE_LABEL } from '../templates';

describe('replyOptionsFor', () => {
  it('offers options by letter type', () => {
    expect(replyOptionsFor('assessment')).toEqual(['installments', 'deferral', 'question', 'objection']);
    expect(replyOptionsFor('invoice')).toEqual(['installments', 'deferral', 'question', 'objection']);
    expect(replyOptionsFor('reminder_notice')).toEqual(['already_paid', 'installments', 'question']);
    expect(replyOptionsFor('hearing')).toEqual(['return_hearing', 'request_documents']);
    expect(replyOptionsFor('info')).toEqual(['question']);
  });
  it('asks 1–2 chip questions per option', () => {
    Object.values(REPLY_QUESTIONS).forEach((qs) => {
      expect(qs.length).toBeGreaterThanOrEqual(1);
      expect(qs.length).toBeLessThanOrEqual(2);
    });
    expect(REPLY_QUESTIONS.installments[0]).toEqual({ id: 'count', label: 'In wie vielen Raten?', choices: ['2 Raten', '3 Raten', '4 Raten'] });
  });
  it('has German labels', () => {
    expect(REPLY_OPTION_LABEL.installments).toBe('Ratenzahlung anfragen');
    expect(NEW_TEMPLATE_LABEL.cancellation).toBe('Kündigung');
  });
});

describe('detectTemplate', () => {
  it('recognises the cancellation template', () => {
    expect(detectTemplate('Handyvertrag kündigen')).toBe('cancellation');
  });
  it('recognises a defect', () => {
    expect(detectTemplate('Die Heizung ist defekt')).toBe('defect');
  });
  it('falls back to the free letter', () => {
    expect(detectTemplate('Hallo')).toBe('free');
  });
  it('asks at most 3 questions', () => {
    Object.values(NEW_TEMPLATE_FIELDS).forEach((f) => expect(f.length).toBeLessThanOrEqual(3));
  });
});

describe('code-like template fields', () => {
  it('code_like_fields_are_marked_fixed_ltr', () => {
    const marked = Object.entries(NEW_TEMPLATE_FIELDS).flatMap(([tpl, fields]) => fields.filter((f) => f.fixedLtr).map((f) => `${tpl}.${f.id}`)).sort();
    expect(marked).toEqual(['address_change.from', 'cancellation.customerNo', 'installments.rate', 'installments.reference', 'objection.noticeDate', 'objection.reference']);
  });
});
