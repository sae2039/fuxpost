/** @file letterDirection.test.ts — Writing direction, language and reference label of a letter come from its text. */
import { contentDirection, letterDirection, letterLanguage, referenceLabel } from '../letterDirection';

const de = { subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren,\nhiermit kündige ich.' };
const fa = { subject: 'لغو قرارداد', body: 'سلام، لطفاً قرارداد را لغو کنید' };
const ar = { subject: 'إلغاء العقد', body: 'السلام عليكم، أرجو إلغاء العقد' };

describe('letterDirection', () => {
  it('ltr_for_german', () => {
    expect(letterDirection(de)).toBe('ltr');
    expect(letterLanguage(de)).toBe('de');
  });
  it('rtl_for_persian', () => {
    expect(letterDirection(fa)).toBe('rtl');
    expect(letterLanguage(fa)).toBe('fa');
  });
  it('rtl_for_arabic', () => {
    expect(letterDirection(ar)).toBe('rtl');
    expect(letterLanguage(ar)).toBe('ar');
  });
  it('direction_ignores_recipient', () => {
    const withRecipient = { ...fa, to: 'Hauptzollamt Düsseldorf AZ-17/26' };
    expect(letterDirection(withRecipient)).toBe('rtl');
  });
  it('tie_and_empty_are_ltr', () => {
    expect(letterDirection({ subject: '', body: '' })).toBe('ltr');
    expect(letterDirection({ subject: '123', body: '45 - 6' })).toBe('ltr');
    expect(letterDirection({ subject: 'abc', body: 'ابج' })).toBe('ltr');
  });
  it('unknown_rtl_language_is_null', () => {
    const d = { subject: '', body: 'ا ب ج د' };
    expect(letterDirection(d)).toBe('rtl');
    expect(letterLanguage(d)).toBeNull();
  });
  it('no_language_evidence_is_null', () => {
    expect(letterLanguage({ subject: '', body: '' })).toBeNull();
    expect(letterLanguage({ subject: '123', body: '' })).toBeNull();
    expect(letterLanguage({ subject: 'Hello', body: 'please cancel my contract' })).toBeNull();
  });
  it('arabic_extended_letter_counts', () => {
    expect(letterDirection({ subject: '', body: 'ࡰ' })).toBe('rtl');
  });
  it('reference_label', () => {
    expect(referenceLabel(de)).toBe('Ihr Zeichen');
    expect(referenceLabel(fa)).toBe('شمارهٔ ارجاع شما');
    expect(referenceLabel(ar)).toBe('مرجعكم');
    expect(referenceLabel({ subject: '', body: 'ا ب ج د' })).toBe('Ref.');
    expect(referenceLabel({ subject: 'Hello', body: '' })).toBe('Ref.');
  });
  it('content_direction_fallback', () => {
    expect(contentDirection('', 'rtl')).toBe('rtl');
    expect(contentDirection('123', 'rtl')).toBe('rtl');
    expect(contentDirection('Hallo', 'rtl')).toBe('ltr');
    expect(contentDirection('سلام', 'ltr')).toBe('rtl');
  });
});
