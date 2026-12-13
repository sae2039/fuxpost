/** @file restore.test.ts — Tests putting the real values back into the AI analysis after redaction. */
import { restoreAnalysis } from '../restore';
import { redact } from '../redaction';
import { parseAnalysis, type AnalysisResult } from '../analysisSchema';
import { validAnalysis } from './fixtures';

const analysis = (over: Record<string, unknown> = {}): AnalysisResult => parseAnalysis({ ...validAnalysis(), ...over });

describe('restoreAnalysis', () => {
  it('ersetzt_alle_textfelder', () => {
    const a = analysis({ todo: 'Antworte als [NAME_1].', explanation: 'Brief an [NAME_1].', reference: '[KUNDENNR_1]' });
    const r = restoreAnalysis(a, { '[NAME_1]': 'Anna Beispiel', '[KUNDENNR_1]': 'K-4815' });
    expect(r.analysis.todo).toBe('Antworte als Anna Beispiel.');
    expect(r.analysis.explanation).toBe('Brief an Anna Beispiel.');
    expect(r.analysis.reference).toBe('K-4815');
    expect(r.unknown).toEqual([]);
  });
  it('unbekannt_in_frist', () => {
    const a = analysis({ due: { date: null, relativeDays: 14, source: 'bis [DATUM_9]' } });
    const r = restoreAnalysis(a, {});
    expect(r.analysis.due.source).toBe('bis [DATUM_9]');
    expect(r.unknown).toEqual([{ group: 'due', token: '[DATUM_9]' }]);
  });
  it('unbekannt_im_betrag', () => {
    const base = validAnalysis();
    const a = analysis({ amount: { ...(base.amount as object), paymentReference: '[IBAN_7]' } });
    expect(restoreAnalysis(a, {}).unknown).toEqual([{ group: 'amount', token: '[IBAN_7]' }]);
  });
  it('platzhalter_veraendert_ist_unbekannt', () => {
    const a = analysis({ todo: 'An [name_1] schreiben' });
    const r = restoreAnalysis(a, { '[NAME_1]': 'Anna' });
    expect(r.analysis.todo).toBe('An [name_1] schreiben');
  });
  it('rundlauf', () => {
    const red = redact('Anna Beispiel, Lindenweg 5, Kundennummer: K-1234, IBAN DE89370400440532013000, a@b.de', {
      firstName: '', lastName: '', zip: '', place: '', name: 'Anna Beispiel', street: 'Lindenweg 5', city: '', email: '', phone: '',
    });
    const placeholders = Object.keys(red.tokens);
    const r = restoreAnalysis(analysis({ todo: placeholders.join(' ') }), red.tokens);
    expect(r.analysis.todo).toBe(Object.values(red.tokens).join(' '));
    expect(r.unknown).toEqual([]);
  });
});
