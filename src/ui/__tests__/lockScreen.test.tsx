/** @file lockScreen.test.tsx — The lock page: app style, no PIN pad, the system authentication starts by itself and with the button. */
import { screen, fireEvent, waitFor } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';

/** Phone that was quiet for six minutes. */
const lockedPhone = async (succeeds: boolean) => {
  const deps = await seededDeps({ settings: { lockEnabled: true, lastActiveAt: new Date(2026, 10, 15, 9, 0, 0).getTime() - 6 * 60_000 } });
  deps.biometrics.succeeds = succeeds;
  return deps;
};

describe('A6 S3 lock page', () => {
  it('shows_the_app_style_page_with_one_button_and_no_digit_pad', async () => {
    await renderApp(await lockedPhone(false));
    expect(await screen.findByTestId('screen-lock')).toBeTruthy();
    expect(screen.getByText('Entsperren')).toBeTruthy();
    expect(screen.queryByLabelText('Ziffer 1')).toBeNull();
    expect(screen.queryByText('PIN vergessen?')).toBeNull();
    expect(screen.getByTestId('fuxi-guard')).toBeTruthy();
  });
  it('starts_the_system_authentication_by_itself_once', async () => {
    const deps = await lockedPhone(false);
    await renderApp(deps);
    await screen.findByTestId('screen-lock');
    await waitFor(() => expect(deps.biometrics.calls).toBe(1));
  });
  it('the_button_asks_again_and_a_refusal_keeps_the_lock', async () => {
    const deps = await lockedPhone(false);
    await renderApp(deps);
    await waitFor(() => expect(deps.biometrics.calls).toBe(1));
    await fireEvent.press(screen.getByText('Entsperren'));
    await waitFor(() => expect(deps.biometrics.calls).toBe(2));
    expect(screen.queryByText('Heute zu tun')).toBeNull();
  });
  it('success_opens_the_app', async () => {
    await renderApp(await lockedPhone(true));
    expect(await screen.findByText('Heute zu tun')).toBeTruthy();
  });
});
