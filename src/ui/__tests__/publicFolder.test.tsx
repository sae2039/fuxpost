/** @file publicFolder.test.tsx — The fixed public backup folder (Documents/FuxPost) is granted once in the profile; where the phone cannot do it, nothing is shown. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import type { TestAppDeps } from '../../state/testing/testAppDeps';

/** Starts the app and opens the profile tab "Schutz". */
const openProtection = async (deps: TestAppDeps) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  await fireEvent.press(await screen.findByLabelText('Schutz'));
  return within(await screen.findByTestId('screen-profile'));
};

describe('öffentlicher Sicherungsordner', () => {
  it('freigabe_einmal_im_profil', async () => {
    const deps = await seededDeps();
    deps.picker.publicFolderSupported = true;
    const p = await openProtection(deps);
    expect(p.getByText('Sicherungsordner auf dem Handy')).toBeTruthy();
    expect(p.getByText(/Documents\/FuxPost/)).toBeTruthy();
    await fireEvent.press(p.getByText('Ordner festlegen'));
    expect(await p.findByText('Ordner ist festgelegt')).toBeTruthy();
    expect(deps.picker.publicFolderGranted).toBe(true);
  });
  it('ohne_unterstuetzung_keine_karte', async () => {
    const deps = await seededDeps();
    const p = await openProtection(deps);
    expect(p.queryByText('Sicherungsordner auf dem Handy')).toBeNull();
  });
});
