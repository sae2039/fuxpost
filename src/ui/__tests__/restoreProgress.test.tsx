/** @file restoreProgress.test.tsx — The restore page: calm fox, spinner and the current step in words. */
import React from 'react';
import { render, screen, act } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppStore } from '../../state/appStore';
import { AppProvider } from '../../state/AppContext';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { ArchiveSearchScreen } from '../screens/ArchiveSearchScreen';

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/** Renders the restore page on a store of its own. */
const setup = async () => {
  const deps = await createTestDependencies();
  const store = createAppStore(deps);
  await render(<AppProvider store={store} deps={deps}><SafeAreaProvider initialMetrics={METRICS}><ArchiveSearchScreen /></SafeAreaProvider></AppProvider>);
  return store;
};

describe('ArchiveSearchScreen', () => {
  it('spinner_und_ruhiger_fuchs', async () => {
    await setup();
    expect(screen.getByTestId('restore-spinner')).toBeTruthy();
    expect(screen.getByText('Sicherung wird wiederhergestellt …')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toContain('rotate');
  });
  it('zeigt_dateien_dann_datenbank', async () => {
    const store = await setup();
    await act(async () => { store.setState({ restoreStage: 'files' }); });
    expect(screen.getByText('Dateien werden wiederhergestellt …')).toBeTruthy();
    await act(async () => { store.setState({ restoreStage: 'database' }); });
    expect(screen.getByText('Datenbank wird wiederhergestellt …')).toBeTruthy();
  });
});
