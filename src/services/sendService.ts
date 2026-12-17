/** @file sendService.ts — Prints, shares or mails a letter (deliverLetter) and, on the user's explicit step, writes the send log (recordSent) (spec W9, W10). */
import { encodeEvent } from '../domain/eventText';
import type { MessageKey } from '../i18n/translate';
import type { DraftContent } from '../domain/types';
import { renderLetterHtml, type LetterLayout } from '../domain/letterLayouts';
import type { PaperFormat } from '../domain/paper';
import type { SendWay, SentDraft } from '../data/letterRepository';
import { logEvent, type ServiceDeps } from './deps';

/** Letter to send; letterId links a reply to its received letter, draftId the stored work draft. */
export type OutgoingLetter = DraftContent & { letterId: string | null; draftId?: string };

/** Message keys of the timeline text of each way ("Antwort als PDF geteilt"). */
const SEND_WAY_EVENT_KEY: Record<SendWay, MessageKey> = { print: 'event.reply.print', pdf: 'event.reply.pdf', email: 'event.reply.email' };

/** Message keys of the name of each way for the send log. */
export const SEND_WAY_KEY: Record<SendWay, MessageKey> = { print: 'sendWay.print', pdf: 'sendWay.pdf', email: 'sendWay.email' };

/**
 * Hands the letter to the chosen output; only after the user's explicit tap.
 * The temporary PDF is deleted afterwards, also when sharing fails, so no letter copy stays in the cache.
 * @param deps Services. @param html Letter HTML. @param subject Subject. @param way Chosen way. @param paper Sheet of the PDF or print.
 */
export const deliver = async (deps: ServiceDeps, html: string, subject: string, way: SendWay, paper: PaperFormat): Promise<void> => {
  if (way === 'print') return deps.output.printHtml(html, paper);
  const pdf = await deps.output.htmlToPdf(html, paper);
  try {
    if (way === 'pdf') await deps.output.share(pdf);
    else await deps.output.email(null, subject, pdf);
  } finally {
    await deps.files.delete(pdf);
  }
};

/**
 * Hands the letter to print, PDF share or mail without logging it; the user decides afterwards whether it counts as sent.
 * @param deps Services. @param draft Letter content. @param way Print, PDF or e-mail. @param layout Look of the letter.
 */
export const deliverLetter = async (deps: ServiceDeps, draft: OutgoingLetter, way: SendWay, layout: LetterLayout = 'din5008'): Promise<void> => {
  const settings = await deps.repo.getSettings();
  const letter = draft.letterId ? await deps.repo.getLetter(draft.letterId) : null;
  const html = renderLetterHtml(layout, draft, settings.profile, settings.signaturePath, deps.clock.now(), letter?.reference ?? null, settings.paper);
  await deliver(deps, html, draft.subject, way, settings.paper);
};

/**
 * Logs the letter as sent, files it under "Gesendet", moves an open reply letter to "In Arbeit" and drops its work draft.
 * @param deps Services. @param draft Letter content (full address). @param way How it left. @param layout Look. @param workDraftId Work draft to remove.
 */
export const recordSent = async (deps: ServiceDeps, draft: OutgoingLetter, way: SendWay, layout: LetterLayout = 'din5008', workDraftId?: string): Promise<SentDraft> => {
  const letter = draft.letterId ? await deps.repo.getLetter(draft.letterId) : null;
  const settings = await deps.repo.getSettings();
  const record: SentDraft = { id: deps.ids.next(), letterId: letter?.id ?? null, way, to: draft.to, subject: draft.subject, body: draft.body, sentAt: deps.clock.now().toISOString(), layout, paper: settings.paper, sender: { profile: settings.profile, signaturePath: settings.signaturePath, reference: letter?.reference ?? null } };
  // All writes happen together or not at all, so a failed step never leaves a half-logged letter.
  await deps.repo.transaction(async () => {
    await deps.repo.saveSentDraft(record);
    if (workDraftId) await deps.repo.deleteWorkDraft(workDraftId);
    if (letter) {
      if (letter.status === 'open') await deps.repo.saveLetter({ ...letter, status: 'in_progress' });
      await logEvent(deps, letter.id, 'reply', encodeEvent(SEND_WAY_EVENT_KEY[way], { subject: draft.subject }));
    }
  });
  return record;
};

/**
 * Delivers and logs in one go (used where no second step is wanted).
 * @param deps Services. @param draft Letter content. @param way Print, PDF or e-mail. @param layout Look of the letter.
 */
export const send = async (deps: ServiceDeps, draft: OutgoingLetter, way: SendWay, layout: LetterLayout = 'din5008'): Promise<SentDraft> => {
  await deliverLetter(deps, draft, way, layout);
  return recordSent(deps, draft, way, layout);
};
