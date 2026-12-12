/** @file hooks.ts — Small UI hooks: current date from the injected clock, a letter with its sender, and shared labels. */
import { useApp, useDeps } from '../state/AppContext';
import type { Letter, LetterStatus, Sender } from '../domain/types';

/** German status words used in lists and the sender sheet. */
export const STATUS_LABEL: Record<LetterStatus, string> = {
  open: 'Offen',
  in_progress: 'In Arbeit',
  done: 'Erledigt',
  waiting_for_connection: 'Wartet auf Verbindung',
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
 * Returns a sender by id.
 * @param id Sender id (may be undefined while the letter is missing).
 */
export const useSender = (id: string | undefined): Sender | undefined => useApp((s) => s.senders.find((x) => x.id === id));
