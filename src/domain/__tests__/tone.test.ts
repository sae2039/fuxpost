/** @file tone.test.ts — Tests the tone list used for writing and rewriting letters. */
import { TONES, toneInstruction } from '../tone';

describe('tone', () => {
  it('fuenf_toene_in_reihenfolge', () => {
    expect(TONES).toEqual(['polite', 'professional', 'friendly', 'casual', 'funny']);
  });
  it('anweisung_nennt_den_ton', () => {
    expect(toneInstruction('funny')).toContain('lustig');
    expect(toneInstruction('polite')).toContain('höflich');
  });
});
