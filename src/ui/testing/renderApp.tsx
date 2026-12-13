/** @file renderApp.tsx — Test helpers: seeded fake dependencies and rendering the whole app. */
import React from 'react';
import { render } from '@testing-library/react-native';
import { AppRoot } from '../AppRoot';
import { createTestDependencies, type TestAppDeps } from '../../state/testing/testAppDeps';
import type { Letter, Sender, Settings } from '../../domain/types';

/** What a test wants in the database before the app starts. */
type Seed = { letters?: Letter[]; senders?: Sender[]; settings?: Partial<Settings> };

/**
 * Creates test dependencies and stores the seed; by default onboarding is done and the lock is off.
 * @param seed Letters, senders and settings to store.
 */
export const seededDeps = async (seed: Seed = {}): Promise<TestAppDeps> => {
  const deps = await createTestDependencies();
  const base = await deps.repo.getSettings();
  await deps.repo.saveSettings({ ...base, signedIn: true, onboardingDone: true, lockEnabled: false, ...seed.settings });
  for (const s of seed.senders ?? []) await deps.repo.saveSender(s);
  for (const l of seed.letters ?? []) await deps.repo.saveLetter(l);
  return deps;
};

/**
 * Renders the full app on the given dependencies.
 * @param deps Test dependencies.
 */
export const renderApp = async (deps: TestAppDeps) => {
  // Short backup delay, so no timer outlives a test.
  const utils = await render(<AppRoot deps={deps} backupDelayMs={5} />);
  return { ...utils, deps };
};
