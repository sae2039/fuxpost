/** @file sendService.ts — Prints, shares or mails a DIN 5008 letter and writes the send log (spec W9, W10). */
import type { DraftContent } from '../domain/types';
import { renderLetterHtml, type LetterLayout } from '../domain/letterLayouts';
import type { PaperFormat } from '../domain/paper';
import type { SendWay, SentDraft } from '../data/letterRepository';
import { logEvent, type ServiceDeps } from './deps';

/** Letter to send; letterId links a reply to its received letter. */
export type OutgoingLetter = DraftContent & { letterId: string | null };

/** German past tense of each way, used in the timeline ("Antwort als PDF geteilt"). */
export const SEND_WAY_PAST: Record<SendWay, string> = { print: 'gedruckt', pdf: 'als PDF geteilt', email: 'per E-Mail gesendet' };

/** German name of each way for the send log. */
export const SEND_WAY_LABEL: Record<SendWay, string> = {
  print: 'WLAN-Drucker / AirPrint (DIN 5008)',
  pdf: 'Als DIN-5008-PDF geteilt',
  email: 'Über Mail-App gesendet',
};

/**
 * Hands the letter to the chosen output; only after the user's explicit tap.
 * The temporary PDF is deleted afterwards, also when sharing fails, so no letter copy stays in the cache.
 * @param deps Services. @param html Letter HTML. @param subject Subject. @param way Chosen way. @param paper Sheet of the PDF or print.
 */
const deliver = async (deps: ServiceDeps, html: string, subject: string, way: SendWay, paper: PaperFormat): Promise<void> => {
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
 * Sends the letter, then logs it, files it under "Gesendet" and moves an open reply letter to "In Arbeit".
 * @param deps Services. @param draft Letter content. @param way Print, PDF or e-mail. @param layout Look of the letter.
 */
export const send = async (deps: ServiceDeps, draft: OutgoingLetter, way: SendWay, layout: LetterLayout = 'din5008'): Promise<SentDraft> => {
  const settings = await deps.repo.getSettings();
  const letter = draft.letterId ? await deps.repo.getLetter(draft.letterId) : null;
  const now = deps.clock.now();
  const html = renderLetterHtml(layout, draft, settings.profile, settings.signaturePath, now, letter?.reference ?? null, settings.paper);
  await deliver(deps, html, draft.subject, way, settings.paper);

  const record: SentDraft = { id: deps.ids.next(), letterId: letter?.id ?? null, way, to: draft.to.split('\n')[0], subject: draft.subject, body: draft.body, sentAt: now.toISOString(), layout };
  await deps.repo.saveSentDraft(record);
  if (letter) {
    if (letter.status === 'open') await deps.repo.saveLetter({ ...letter, status: 'in_progress' });
    await logEvent(deps, letter.id, 'reply', `Antwort ${SEND_WAY_PAST[way]}: ${draft.subject}`);
  }
  return record;
};
