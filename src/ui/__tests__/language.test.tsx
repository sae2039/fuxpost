/** @file language.test.tsx — The app in ten languages: choice in the profile and in onboarding, right-to-left for Persian and Arabic. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies } from '../../state/testing/testAppDeps';
import { translate } from '../../i18n/translate';
import '../../i18n';

describe('language', () => {
  it('switches the app to Persian, right to left', async () => {
    const deps = await seededDeps();
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(within(await screen.findByTestId('screen-profile')).getByLabelText('فارسی'));
    expect(await screen.findByLabelText(translate('fa', 'tab.archive'))).toBeTruthy();
    expect(screen.getByTestId('screen-profile').props.style).toEqual(expect.objectContaining({ direction: 'rtl' }));
    expect((await deps.repo.getSettings()).language).toBe('fa');
  });
  it('switches the app to English', async () => {
    await renderApp(await seededDeps());
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(within(await screen.findByTestId('screen-profile')).getByLabelText('English'));
    expect(await screen.findByLabelText('Archive')).toBeTruthy();
    expect(screen.getByTestId('screen-profile').props.style).toEqual(expect.objectContaining({ direction: 'ltr' }));
  });
  it('uses the device language when nothing is chosen', async () => {
    const deps = await seededDeps();
    deps.locale = 'tr-TR';
    await renderApp(deps);
    expect(await screen.findByLabelText(translate('tr', 'tab.archive'))).toBeTruthy();
  });
  it('offers the language in the first onboarding step', async () => {
    const deps = await createTestDependencies();
    await renderApp(deps);
    const onboarding = within(await screen.findByTestId('screen-onboarding'));
    await fireEvent.press(onboarding.getByLabelText('العربية'));
    expect((await deps.repo.getSettings()).language).toBe('ar');
  });
});
