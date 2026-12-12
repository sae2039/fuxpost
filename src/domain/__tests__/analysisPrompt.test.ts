/** @file analysisPrompt.test.ts — The system prompt tells the model to keep placeholders as they are. */
import { SYSTEM_PROMPT } from '../analysisPrompt';

describe('SYSTEM_PROMPT', () => {
  it('nennt_platzhalter_regel', () => {
    expect(SYSTEM_PROMPT).toContain('[NAME_1]');
    expect(SYSTEM_PROMPT).toContain('rate nie');
    expect(SYSTEM_PROMPT).toContain('keine Rechtsberatung');
  });
});
