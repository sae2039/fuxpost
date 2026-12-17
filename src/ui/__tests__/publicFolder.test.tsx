/** @file publicFolder.test.tsx — The fixed public backup folder (Documents/FuxPost) is granted once in the profile; where the phone cannot do it, nothing is shown. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import type { TestAppDeps } from '../../state/testing/testAppDeps';
import { UserError } from '../../domain/userError';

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

describe('öffentlicher Ordner: vollständige Kopie', () => {
  it('freigabe_kopiert_den_privaten_spiegel', async () => {
    const deps = await seededDeps();
    deps.picker.publicFolderSupported = true;
    let copied = 0;
    deps.mirror.copyToSecondary = async () => { copied += 1; };
    const p = await openProtection(deps);
    await fireEvent.press(p.getByText('Ordner festlegen'));
    expect(await p.findByText('Ordner ist festgelegt')).toBeTruthy();
    expect(copied).toBe(1);
  });
  it('zugriff_entzogen_zeigt_den_fehler_statt_festgelegt', async () => {
    const deps = await seededDeps();
    deps.picker.publicFolderSupported = true;
    deps.mirror.copyToSecondary = async () => { throw new UserError('error.publicFolderDenied'); };
    const p = await openProtection(deps);
    await fireEvent.press(p.getByText('Ordner festlegen'));
    expect(await p.findByText('Der Ordner auf dem Handy ist nicht erreichbar. Bitte wähle ihn noch einmal und erlaube den Zugriff.')).toBeTruthy();
    expect(p.queryByText('Ordner ist festgelegt')).toBeNull();
  });
});
