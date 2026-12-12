/** @file rootNavigation.tsx — Gives sheets and tab screens access to the root navigator (open a letter from anywhere). */
import React, { createContext, useContext } from 'react';
import type { NavigationContainerRefWithCurrent } from '@react-navigation/native';
import type { RootStackParamList } from './types';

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
 * Returns helpers to open a letter, go to the start screen or start processing.
 */
export const useRootNavigation = () => {
  const ref = useContext(RootNavigationContext);
  if (!ref) throw new Error('RootNavigationProvider fehlt');
  return {
    /** Opens the letter card. */
    openLetter: (letterId: string) => { if (ref.isReady()) ref.navigate('Letter', { letterId }); },
    /** Goes back to the start tab, closing the letter card. */
    goHome: () => { if (ref.isReady()) ref.navigate('Tabs', { screen: 'Home' }); },
    /** Starts the processing screen for captured pages. */
    startProcessing: (imagePaths: string[], source: string) => { if (ref.isReady()) ref.navigate('Processing', { imagePaths, source }); },
  };
};
