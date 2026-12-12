/** @file folders.ts — Standard folders and learning the default folder per sender (spec A1). */
import type { Sender } from './types';

/** The 8 fixed standard folders. */
export const STANDARD_FOLDERS = ['Behörden', 'Steuern', 'Versicherung', 'Bank', 'Arbeit', 'Wohnung', 'Gesundheit', 'Auto'];

/** Automatic folder for outgoing letters. */
export const SENT_FOLDER = 'Gesendet';

/**
 * Picks the folder for a new letter: the learned sender folder beats the AI suggestion.
 * @param suggested Folder suggested by the analysis. @param sender Known sender or null.
 */
export const resolveFolder = (suggested: string, sender: Sender | null): string => sender?.defaultFolder ?? suggested;

/**
 * Returns the sender with the chosen folder remembered as default.
 * @param sender Sender. @param folder Folder the user chose.
 */
export const learnFolder = (sender: Sender, folder: string): Sender => ({ ...sender, defaultFolder: folder });
