/** @file AppContext.tsx — React context that provides the store and the dependencies to all screens. */
import React, { createContext, useContext } from 'react';
import { useStore } from 'zustand';
import type { AppStore, AppState } from './appStore';
import type { AppDeps } from './appDeps';

type AppContextValue = { store: AppStore; deps: AppDeps };

const AppContext = createContext<AppContextValue | null>(null);

/**
 * Provides store and dependencies.
 * @param props store, deps and children.
 */
export const AppProvider = ({ store, deps, children }: AppContextValue & { children: React.ReactNode }) => (
  <AppContext.Provider value={{ store, deps }}>{children}</AppContext.Provider>
);

/**
 * Returns the context or throws when used outside the provider.
 */
const useAppContext = (): AppContextValue => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('AppProvider fehlt');
  return ctx;
};

/**
 * Selects a slice of the app state and re-renders when it changes.
 * @param selector Picks what the component needs.
 */
export const useApp = <T,>(selector: (s: AppState) => T): T => useStore(useAppContext().store, selector);

/**
 * Returns the dependency set (for reads like page lists).
 */
export const useDeps = (): AppDeps => useAppContext().deps;
