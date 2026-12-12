/** @file sampleLetter.test.ts — Tests for the built-in sample letter of the onboarding (spec O2). */
import { createSampleLetter } from '../sampleLetter';
import { day } from './fixtures';

describe('createSampleLetter', () => {
  it('creates a marked sample customs letter relative to today', () => {
    const { letter, sender } = createSampleLetter(day(2026, 11, 15));
    expect(letter.isSample).toBe(true);
    expect(letter.title.startsWith('Muster:')).toBe(true);
    expect(letter.amountValue).toBe(187);
    expect(letter.receivedOn).toBe('2026-11-15');
    expect(letter.dueDate).toBe('2026-11-21');
    expect(letter.senderId).toBe(sender.id);
    expect(letter.originalText).toContain(letter.dueSource ?? 'x');
  });
});
