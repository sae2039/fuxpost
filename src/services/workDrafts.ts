/** @file workDrafts.ts — Services around letters in progress: save, delete, bring a sent letter back as a draft, write again with the AI, change tone (K5, K6, K8). */
import { UserError } from '../domain/userError';
import type { DraftContent } from '../domain/types';
import type { Tone } from '../domain/tone';
import type { WorkDraft } from '../data/letterRepository';
import { reviseLetterWithAi, writeLetterWithAi } from './letterWriter';
import type { ServiceDeps } from './deps';

/** Thrown when a letter has no stored AI request and so cannot be generated again. */
class CannotRegenerate extends UserError {
  /** Creates the error with a user-facing message. */
  constructor() {
    super('error.cannotRegenerate');
    this.name = 'CannotRegenerate';
  }
}

/**
 * Stores a work draft and stamps the time of the change.
 * @param deps Services. @param d Draft.
 */
export const saveDraft = async (deps: ServiceDeps, d: WorkDraft): Promise<void> => {
  await deps.repo.saveWorkDraft({ ...d, updatedAt: deps.clock.now().toISOString() });
};

/**
 * Deletes a work draft for good.
 * @param deps Services. @param id Draft id.
 */
export const deleteWorkDraft = (deps: ServiceDeps, id: string): Promise<void> => deps.repo.deleteWorkDraft(id);

/**
 * Deletes one sent letter from the log for good.
 * @param deps Services. @param id Id of the log entry.
 */
export const deleteSentLetter = (deps: ServiceDeps, id: string): Promise<void> => deps.repo.deleteSentDraft(id);

/**
 * Copies a sent letter back into an editable draft (full address, subject, text, layout); the log entry stays.
 * @param deps Services. @param sentId Id of the log entry.
 */
export const reopenSentAsDraft = async (deps: ServiceDeps, sentId: string): Promise<WorkDraft> => {
  const sent = (await deps.repo.listSentDrafts()).find((d) => d.id === sentId);
  if (!sent) throw new CannotRegenerate();
  const content: DraftContent = { to: sent.to, subject: sent.subject, body: sent.body };
  const draft: WorkDraft = { id: deps.ids.next(), letterId: sent.letterId, content, layout: sent.layout, source: { kind: 'ai', draft: content, ...(sent.letterId ? { letterId: sent.letterId } : {}) }, updatedAt: '', ...(sent.paper ? { paper: sent.paper } : {}) };
  await saveDraft(deps, draft);
  return (await deps.repo.getWorkDraft(draft.id)) ?? draft;
};

/**
 * Lets the AI write the letter again from the stored request.
 * @param deps Services. @param d Draft made by the AI with a request.
 */
export const regenerateDraft = async (deps: ServiceDeps, d: WorkDraft): Promise<DraftContent> => {
  if (d.source.kind !== 'ai' || !d.source.request) throw new CannotRegenerate();
  return writeLetterWithAi(deps, d.source.request.description, d.source.request.reply, d.source.request.tone);
};

/**
 * Rewrites the letter text in another tone with the AI (for AI letters and own letters).
 * @param deps Services. @param content Letter as it is now. @param tone Wanted tone.
 */
export const reviseDraftTone = (deps: ServiceDeps, content: DraftContent, tone: Tone): Promise<DraftContent> => reviseLetterWithAi(deps, content, 'tone', tone);
