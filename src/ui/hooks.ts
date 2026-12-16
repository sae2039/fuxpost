/** @file hooks.ts — Small UI hooks: current date from the injected clock, a letter with its sender, opening the editor, shared labels. */
import { useState } from 'react';
import { useApp, useDeps } from '../state/AppContext';
import type { Letter, LetterStatus, Sender } from '../domain/types';
import { hasSenderData, type DraftSource } from './draftSource';
import { useRootNavigation } from './navigation/rootNavigation';
import type { MessageKey } from '../i18n/translate';
import type { DraftContent } from '../domain/types';

/** Message keys of the status words used in lists and the sender sheet. */
export const STATUS_LABEL_KEY: Record<LetterStatus, MessageKey> = {
  open: 'archive.openOnly',
  in_progress: 'status.inProgress',
  done: 'letter.done',
  waiting_for_connection: 'status.waiting',
};

/** Message keys of the meaning of an amount (spec H6). */
export const AMOUNT_KIND_LABEL_KEY: Record<Letter['amountKind'], MessageKey> = {
  to_pay: 'amountKind.toPay',
  refund: 'amountKind.refund',
  installment_info: 'amountKind.installmentInfo',
  threatened: 'amountKind.threatened',
  none: 'letter.noAmount',
};

/** Message keys of the payment way (spec H6). */
export const PAYMENT_METHOD_LABEL_KEY: Record<Letter['paymentMethod'], MessageKey> = {
  transfer: 'letter.transfer',
  direct_debit: 'payment.directDebit',
  already_paid: 'payment.alreadyPaid',
  none: 'payment.none',
};

/**
 * Returns "now" from the dependency clock (fixed in tests).
 */
export const useNow = (): Date => useDeps().clock.now();

/**
 * Returns a letter by id, or undefined when it was deleted.
 * @param id Letter id.
 */
export const useLetter = (id: string): Letter | undefined => useApp((s) => s.letters.find((l) => l.id === id));

/**
 * Returns a function that opens the editor; asks once for the sender data first when the profile is empty (lazy profiling).
 */
export const useOpenEditor = (): ((source: DraftSource, draftId?: string) => void) => {
  const profile = useApp((s) => s.settings.profile);
  const openSheet = useApp((s) => s.openSheet);
  const nav = useRootNavigation();
  return (source, draftId) => {
    if (hasSenderData(profile)) nav.openEditor(source, draftId);
    else openSheet({ kind: 'senderProfile', onDone: () => nav.openEditor(source, draftId) });
  };
};

/**
 * Returns today plus all letters and senders, the data most screens list.
 */
export const useLetterData = (): { today: Date; letters: Letter[]; senders: Sender[] } => {
  const today = useNow();
  const letters = useApp((s) => s.letters);
  const senders = useApp((s) => s.senders);
  return { today, letters, senders };
};

/**
 * Returns the sheet closer and an action runner that closes the sheet first, then runs the service with a toast.
 */
export const useSheetAction = () => {
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  /**
   * @param action Service call. @param toast Message on success.
   */
  const act: typeof run = async (action, toast) => {
    close();
    return run(action, toast);
  };
  return { close, act };
};

/**
 * Returns a sender by id.
 * @param id Sender id (may be undefined while the letter is missing).
 */
export const useSender = (id: string | undefined): Sender | undefined => useApp((s) => s.senders.find((x) => x.id === id));

/**
 * Lets the user's AI write a letter and opens it in the editor; without an AI connection it only raises `needAi`.
 * @returns Whether it works, whether the connection is missing, and `write(make, toSource)`.
 */
export const useAiLetter = () => {
  const connected = useApp((s) => Boolean(s.settings.aiConnection));
  const run = useApp((s) => s.run);
  const openEditor = useOpenEditor();
  const [busy, setBusy] = useState(false);
  const [needAi, setNeedAi] = useState(false);
  const write = async (make: (deps: Parameters<Parameters<typeof run>[0]>[0]) => Promise<DraftContent>, toSource: (draft: DraftContent) => DraftSource): Promise<void> => {
    if (!connected) { setNeedAi(true); return; }
    setBusy(true);
    const draft = await run(make);
    setBusy(false);
    if (draft) openEditor(toSource(draft));
  };
  return { busy, needAi, write };
};
