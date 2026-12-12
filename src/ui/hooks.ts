/** @file hooks.ts — Small UI hooks: current date from the injected clock, a letter with its sender, opening the editor, shared labels. */
import { useApp, useDeps } from '../state/AppContext';
import type { Letter, LetterStatus, Sender } from '../domain/types';
import { hasSenderData, type DraftSource } from './draftSource';
import { useRootNavigation } from './navigation/rootNavigation';

/** German status words used in lists and the sender sheet. */
export const STATUS_LABEL: Record<LetterStatus, string> = {
  open: 'Offen',
  in_progress: 'In Arbeit',
  done: 'Erledigt',
  waiting_for_connection: 'Wartet auf Verbindung',
};

/** German words for the meaning of an amount (spec H6). */
export const AMOUNT_KIND_LABEL: Record<Letter['amountKind'], string> = {
  to_pay: 'Zu zahlen',
  refund: 'Erstattung',
  installment_info: 'Rate (nur Info)',
  threatened: 'Angedroht',
  none: 'Kein Betrag',
};

/** German words for the payment way (spec H6). */
export const PAYMENT_METHOD_LABEL: Record<Letter['paymentMethod'], string> = {
  transfer: 'Überweisung',
  direct_debit: 'Lastschrift',
  already_paid: 'Schon bezahlt',
  none: 'Keine Zahlung',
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
export const useOpenEditor = (): ((source: DraftSource) => void) => {
  const profile = useApp((s) => s.settings.profile);
  const openSheet = useApp((s) => s.openSheet);
  const nav = useRootNavigation();
  return (source) => {
    if (hasSenderData(profile)) nav.openEditor(source);
    else openSheet({ kind: 'senderProfile', onDone: () => nav.openEditor(source) });
  };
};

/**
 * Returns a sender by id.
 * @param id Sender id (may be undefined while the letter is missing).
 */
export const useSender = (id: string | undefined): Sender | undefined => useApp((s) => s.senders.find((x) => x.id === id));
