/** @file draftSource.ts — What a draft was made from (reply answers, new-letter fields or the AI), so the editor can rewrite it in another style. */
import type { DraftContent, Letter, Profile, Sender } from '../domain/types';
import { buildNewDraft, buildReplyDraft, type DraftStyle } from '../domain/draft';
import type { Tone } from '../domain/tone';
import type { NewTemplate, ReplyOption } from '../domain/templates';

/** What the user asked the AI for, kept so the letter can be generated again. */
export type AiRequest = { description: string; reply?: { title: string; text: string }; tone?: Tone };

/** Inputs of a reply, a new letter from a template, or a letter written by the AI. */
export type DraftSource =
  | { kind: 'reply'; letterId: string; option: ReplyOption; answers: Record<string, string> }
  | { kind: 'new'; template: NewTemplate; description: string; answers: Record<string, string> }
  | { kind: 'ai'; draft: DraftContent; request?: AiRequest; letterId?: string };

/**
 * Builds the draft for a source in the given style; null when the replied letter is gone. An AI letter has no styles.
 * @param source Inputs. @param style Rewrite style. @param letters All letters. @param senders All senders. @param profile User profile.
 */
export const buildDraft = (source: DraftSource, style: DraftStyle, letters: Letter[], senders: Sender[], profile: Profile): DraftContent | null => {
  if (source.kind === 'ai') return source.draft;
  if (source.kind === 'new') return buildNewDraft(source.template, source.description, source.answers, style, profile);
  const letter = letters.find((l) => l.id === source.letterId);
  const sender = letter ? senders.find((s) => s.id === letter.senderId) : undefined;
  if (!letter || !sender) return null;
  return buildReplyDraft(letter, sender, source.option, source.answers, style, profile);
};

/**
 * Tells whether the profile has what a letter needs as sender (name, street, city).
 * @param p Profile.
 */
export const hasSenderData = (p: Profile): boolean => Boolean(p.name.trim() && p.street.trim() && p.city.trim());
