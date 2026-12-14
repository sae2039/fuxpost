/** @file rootNavigation.tsx — Gives sheets and tab screens access to the root navigator (open a letter, reply, write, go home). */
import React, { createContext, useContext } from 'react';
import { StackActions, type NavigationContainerRefWithCurrent } from '@react-navigation/native';
import type { RootStackParamList } from './types';
import type { NewTemplate } from '../../domain/templates';
import type { DraftSource } from '../draftSource';

/** Reference to the app's navigation container. */
export type RootNavigationRef = NavigationContainerRefWithCurrent<RootStackParamList>;

const RootNavigationContext = createContext<RootNavigationRef | null>(null);

/**
 * Provides the navigation reference.
 * @param props value and children.
 */
export const RootNavigationProvider = ({ value, children }: { value: RootNavigationRef; children: React.ReactNode }) => (
  <RootNavigationContext.Provider value={value}>{children}</RootNavigationContext.Provider>
);

/**
 * Returns helpers that work from any screen or sheet.
 */
export const useRootNavigation = () => {
  const ref = useContext(RootNavigationContext);
  if (!ref) throw new Error('RootNavigationProvider fehlt');
  return {
    /** Opens the letter card on top of the current screen. */
    openLetter: (letterId: string) => { if (ref.isReady()) ref.dispatch(StackActions.push('Letter', { letterId })); },
    /** Shows only the letter card above the tabs (after sending, "Zum Vorgang"). */
    showLetterOnly: (letterId: string) => { if (ref.isReady()) ref.reset({ index: 1, routes: [{ name: 'Tabs' }, { name: 'Letter', params: { letterId } }] }); },
    /** Closes everything above the tabs and shows the start tab. */
    goHome: () => { if (ref.isReady()) ref.reset({ index: 0, routes: [{ name: 'Tabs', params: { screen: 'Home' } }] }); },
    /** Starts the processing screen for captured pages. */
    startProcessing: (imagePaths: string[], source: string) => { if (ref.isReady()) ref.dispatch(StackActions.push('Processing', { imagePaths, source })); },
    /** Opens the reply flow of a letter. */
    openReply: (letterId: string) => { if (ref.isReady()) ref.dispatch(StackActions.push('Reply', { letterId })); },
    /** Opens a new letter, optionally with a template chosen. */
    openNewLetter: (template?: NewTemplate) => { if (ref.isReady()) ref.dispatch(StackActions.push('NewLetter', { template })); },
    /** Opens the editor for a draft. */
    openEditor: (source: DraftSource) => { if (ref.isReady()) ref.dispatch(StackActions.push('Editor', { source })); },
    /** Shows the send log of a sent letter. */
    showSent: (sentId: string) => { if (ref.isReady()) ref.dispatch(StackActions.push('Sent', { sentId })); },
    /** Opens the scan screen (camera, page strip, Wi-Fi scanner). */
    openScan: () => { if (ref.isReady()) ref.dispatch(StackActions.push('Scan')); },
    /** Shows a sent letter from the archive. */
    openSentLetter: (sentId: string) => { if (ref.isReady()) ref.dispatch(StackActions.push('SentLetter', { sentId })); },
    /** Opens the assistant that connects the user's own AI. */
    openAiConnect: () => { if (ref.isReady()) ref.dispatch(StackActions.push('AiConnect')); },
    /** Opens the gallery of all Fuxi drawings. */
    openFuxiGallery: () => { if (ref.isReady()) ref.dispatch(StackActions.push('FuxiGallery')); },
  };
};
