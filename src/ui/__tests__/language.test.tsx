/** @file language.test.tsx — The app in ten languages: choice in the profile and in onboarding, right-to-left for Persian and Arabic. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { translate } from '../../i18n/translate';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';
import '../../i18n';

describe('language', () => {
  it('switches the app to Persian, right to left', async () => {
    const deps = await seededDeps();
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(await screen.findByLabelText('App'));
    await fireEvent.press(within(await screen.findByTestId('picker-language')).getByLabelText('فارسی'));
    expect(await screen.findByLabelText(translate('fa', 'tab.archive'))).toBeTruthy();
    expect(screen.getByTestId('screen-profile').props.style).toEqual(expect.objectContaining({ direction: 'rtl' }));
    expect((await deps.repo.getSettings()).language).toBe('fa');
  });
  it('switches the app to English', async () => {
    await renderApp(await seededDeps());
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(await screen.findByLabelText('App'));
    await fireEvent.press(within(await screen.findByTestId('picker-language')).getByLabelText('English'));
    expect(await screen.findByLabelText('Archive')).toBeTruthy();
    expect(screen.getByTestId('screen-profile').props.style).toEqual(expect.objectContaining({ direction: 'ltr' }));
  });
  it('uses the device language when nothing is chosen', async () => {
    const deps = await seededDeps();
    deps.locale = 'tr-TR';
    await renderApp(deps);
    expect(await screen.findByLabelText(translate('tr', 'tab.archive'))).toBeTruthy();
  });
  it('shows onboarding, lock, profile and letter card in English', async () => {
    const fresh = await createTestDependencies();
    fresh.locale = 'en-US';
    const first = await renderApp(fresh);
    expect(await screen.findByText('Restore backup')).toBeTruthy();
    expect(screen.getByText('Welcome to Fuxpost')).toBeTruthy();
    first.unmount();

    const locked = await seededDeps({ settings: { lockEnabled: true, lastActiveAt: new Date(2026, 10, 15, 9, 0, 0).getTime() - 6 * 60_000 } });
    locked.locale = 'en-US';
    const lock = await renderApp(locked);
    expect(await screen.findByText('Fuxpost is locked')).toBeTruthy();
    lock.unmount();

    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()] });
    deps.locale = 'en-US';
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profile'));
    const profile = within(await screen.findByTestId('screen-profile'));
    expect(profile.getByText('Save profile')).toBeTruthy();
    await fireEvent.press(profile.getByLabelText('App'));
    expect(profile.getByLabelText('Dark mode')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Home'));
    await fireEvent.press(await screen.findByText(makeLetter().title));
    const card = within(await screen.findByTestId('screen-letter'));
    expect(card.getByText('Deadline')).toBeTruthy();
    expect(card.getByText('Amount')).toBeTruthy();
    await fireEvent.press(card.getByText('Remind'));
    expect(within(await screen.findByTestId('sheet-remind')).getByText('Save')).toBeTruthy();
  });
  it('offers the language on the sign-in page', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Sprache wählen'));
    await fireEvent.press(await screen.findByLabelText('العربية'));
    expect((await deps.repo.getSettings()).language).toBe('ar');
  });
});
