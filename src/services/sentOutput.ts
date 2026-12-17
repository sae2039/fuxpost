/** @file sentOutput.ts — A sent letter from the archive printed, shared as PDF, saved as PDF or mailed again, as it was sent; nothing is logged (S2, A2). */
import type { ServiceDeps } from './deps';
import { deliver } from './sendService';
import type { SentDraft } from '../data/letterRepository';
import { renderLetterHtml } from '../domain/letterLayouts';
import { DEFAULT_PAPER, type PaperFormat } from '../domain/paper';

/** Start of the name of a saved sent letter. */
const FILE_PREFIX = 'Brief';

/**
 * Finds one entry of the send log.
 * @param deps Services. @param sentId Id of the entry.
 */
const requireSent = async (deps: ServiceDeps, sentId: string): Promise<SentDraft> => {
  const found = (await deps.repo.listSentDrafts()).find((d) => d.id === sentId);
  if (!found) throw new Error(`missing-sent-letter:${sentId}`);
  return found;
};

/**
 * HTML and paper of a sent letter. New entries carry the sender data of that day; older entries use today's profile, signature and the reference of the linked letter; a missing paper means A4 portrait.
 * @param deps Services. @param sent Entry of the send log.
 */
const sentHtml = async (deps: ServiceDeps, sent: SentDraft): Promise<{ html: string; paper: PaperFormat }> => {
  const settings = await deps.repo.getSettings();
  const linked = sent.letterId ? await deps.repo.getLetter(sent.letterId) : null;
  const sender = sent.sender ?? { profile: settings.profile, signaturePath: settings.signaturePath, reference: linked?.reference ?? null };
  const paper = sent.paper ?? DEFAULT_PAPER;
  const html = renderLetterHtml(sent.layout, { to: sent.to, subject: sent.subject, body: sent.body }, sender.profile, sender.signaturePath, new Date(sent.sentAt), sender.reference, paper);
  return { html, paper };
};

/**
 * Two-digit number.
 * @param n Value below 100.
 */
const two = (n: number): string => String(n).padStart(2, '0');

/**
 * File name of a saved sent letter.
 * @param sent Entry of the send log.
 */
const sentFileName = (sent: SentDraft): string => {
  const at = new Date(sent.sentAt);
  const subject = sent.subject.replace(/[\\/:*?"<>|]/g, '_').trim() || 'Brief';
  return `${[FILE_PREFIX, subject, at.getFullYear(), two(at.getMonth() + 1), two(at.getDate())].join('-')}.pdf`;
};

/**
 * Opens the print dialog for a sent letter.
 * @param deps Services. @param sentId Id of the entry.
 */
export const printSent = async (deps: ServiceDeps, sentId: string): Promise<void> => {
  const { html, paper } = await sentHtml(deps, await requireSent(deps, sentId));
  await deps.output.printHtml(html, paper);
};

/**
 * Opens the share sheet with the letter as PDF.
 * @param deps Services. @param sentId Id of the entry.
 */
export const shareSentPdf = async (deps: ServiceDeps, sentId: string): Promise<void> => {
  const sent = await requireSent(deps, sentId);
  const { html, paper } = await sentHtml(deps, sent);
  await deliver(deps, html, sent.subject, 'pdf', paper);
};

/**
 * Opens the mail app with the letter as PDF attachment.
 * @param deps Services. @param sentId Id of the entry.
 */
export const emailSent = async (deps: ServiceDeps, sentId: string): Promise<void> => {
  const sent = await requireSent(deps, sentId);
  const { html, paper } = await sentHtml(deps, sent);
  await deliver(deps, html, sent.subject, 'email', paper);
};

/**
 * Saves the letter as PDF in the chosen folder and returns the file name; the temporary PDF is deleted afterwards.
 * @param deps Services. @param sentId Id of the entry. @param dirUri Folder the user picked.
 */
export const saveSentPdf = async (deps: ServiceDeps, sentId: string, dirUri: string): Promise<string> => {
  const sent = await requireSent(deps, sentId);
  const { html, paper } = await sentHtml(deps, sent);
  const pdf = await deps.output.htmlToPdf(html, paper);
  const name = sentFileName(sent);
  try {
    await deps.output.savePdf(dirUri, name, pdf);
  } finally {
    await deps.files.delete(pdf);
  }
  return name;
};
