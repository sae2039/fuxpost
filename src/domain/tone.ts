/** @file tone.ts — The tones a letter can be written or rewritten in, and the German instruction each gives the AI. */

/** Tone of a letter. */
export type Tone = 'polite' | 'professional' | 'friendly' | 'casual' | 'funny';

/** All tones in display order. */
export const TONES: readonly Tone[] = ['polite', 'professional', 'friendly', 'casual', 'funny'];

const INSTRUCTION: Record<Tone, string> = {
  polite: 'Schreibe in einem besonders höflichen, respektvollen Ton.',
  professional: 'Schreibe in einem professionellen, sachlichen Ton.',
  friendly: 'Schreibe in einem freundlichen, warmherzigen Ton.',
  casual: 'Schreibe in einem lockeren, ungezwungenen Ton.',
  funny: 'Schreibe in einem lustigen, humorvollen Ton, bleibe aber verständlich und anständig.',
};

/**
 * One German sentence for the AI that asks for the tone.
 * @param tone Chosen tone.
 */
export const toneInstruction = (tone: Tone): string => INSTRUCTION[tone];
