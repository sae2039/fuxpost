/** @file progressDialog.test.tsx — The progress dialog shows the title, a bar, the percent and the page count of a running backup action (S3). */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import { createAppStore } from '../../state/appStore';
import { AppProvider } from '../../state/AppContext';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { ProgressDialog } from '../components/ProgressDialog';

/** Renders the dialog on a fresh store and returns the store. */
const renderDialog = async () => {
  const deps = await createTestDependencies();
  const store = createAppStore(deps);
  await render(<AppProvider store={store} deps={deps}><ProgressDialog /></AppProvider>);
  return store;
};

describe('progress dialog', () => {
  it('shows_nothing_without_a_running_action', async () => {
    await renderDialog();
    expect(screen.queryByTestId('progress-dialog')).toBeNull();
  });
  it('shows_bar_percent_and_page_count', async () => {
    const store = await renderDialog();
    store.setState({ progress: { title: 'progress.export', percent: 42, page: 2, pages: 5, step: 'pages' } });
    expect(await screen.findByTestId('progress-dialog')).toBeTruthy();
    expect(screen.getByText('Sicherungsdatei wird erstellt …')).toBeTruthy();
    expect(screen.getByTestId('progress-percent').props.children).toBe('42 %');
    expect(screen.getByText('Seite 2 von 5')).toBeTruthy();
    expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 42 });
  });
  it('disappears_when_the_action_ends', async () => {
    const store = await renderDialog();
    store.setState({ progress: { title: 'progress.backup', percent: 10, step: 'pages' } });
    expect(await screen.findByTestId('progress-dialog')).toBeTruthy();
    store.setState({ progress: null });
    await waitFor(() => expect(screen.queryByTestId('progress-dialog')).toBeNull());
  });
});
