/** @file analysisPrompt.test.ts — The system prompt keeps placeholders, gives no legal advice and names the user's language. */
import { analysisSystemPrompt } from '../analysisPrompt';

describe('analysisSystemPrompt', () => {
  it('nennt_platzhalter_regel', () => {
    const p = analysisSystemPrompt('de');
    expect(p).toContain('[NAME_1]');
    expect(p).toContain('rate nie');
    expect(p).toContain('keine Rechtsberatung');
  });
  it('erklaerung_in_brief_und_muttersprache', () => {
    const p = analysisSystemPrompt('zh');
    expect(p).toContain('Chinesisch');
    expect(p).toContain('explanationNative');
    expect(p).toContain('letterLanguage');
  });
});
