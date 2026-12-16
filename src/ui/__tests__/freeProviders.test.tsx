/** @file freeProviders.test.tsx — The assistant's "start for free" section: free providers first, the three-step guide to a free key and the Groq connection flow. */
import { Linking } from 'react-native';
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import type { TestAppDeps } from '../../state/testing/testAppDeps';
import { probeAnswer } from '../../domain/__tests__/fixtures';
import { answeringFetch } from '../../platform/fakes';
import { de } from '../../i18n/de';

/**
 * Opens the profile and taps "KI verbinden".
 * @param deps Test dependencies.
 */
const openAssistant = async (deps: TestAppDeps) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  await fireEvent.press(await screen.findByLabelText('KI'));
  await fireEvent.press(await screen.findByText('KI verbinden'));
  return within(await screen.findByTestId('screen-aiConnect'));
};

describe('Free providers in the assistant', () => {
  it('free_section_first', async () => {
    const a = await openAssistant(await seededDeps());
    expect(a.getByText(de['ai.freeStart'])).toBeTruthy();
    expect(a.getByText(de['ai.otherProviders'])).toBeTruthy();
    const names = ['Groq', 'Google Gemini', 'Mistral', 'OpenAI', 'Anthropic Claude', 'Eigener Server'];
    const labels = a.getAllByRole('button').map((b) => String(b.props.accessibilityLabel ?? ''));
    const order = names.map((n) => labels.findIndex((l) => l.startsWith(`${n}.`)));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });
  it('free_cards_show_hint', async () => {
    const a = await openAssistant(await seededDeps());
    for (const key of ['ai.freeTier.groq', 'ai.freeTier.gemini', 'ai.freeTier.mistral'] as const) expect(a.getByText(de[key])).toBeTruthy();
    expect(a.getAllByText(/Kostenloser Schlüssel möglich/)).toHaveLength(3);
  });
  it('free_form_shows_three_steps', async () => {
    const a = await openAssistant(await seededDeps());
    await fireEvent.press(a.getByText('Groq'));
    expect(await a.findByText(de['ai.freeSteps.1'])).toBeTruthy();
    expect(a.getByText(de['ai.freeSteps.2'])).toBeTruthy();
    expect(a.getByText(de['ai.freeSteps.3'])).toBeTruthy();
    expect(a.getByText(de['ai.freeNote'])).toBeTruthy();
  });
  it('paid_form_has_no_steps', async () => {
    const a = await openAssistant(await seededDeps());
    await fireEvent.press(a.getByText('OpenAI'));
    await a.findByLabelText('API-Schlüssel');
    expect(a.queryByText(de['ai.freeSteps.1'])).toBeNull();
    expect(a.queryByText(de['ai.freeNote'])).toBeNull();
  });
  it('free_flow_groq', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const deps = await seededDeps();
    deps.fetch = answeringFetch(probeAnswer());
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('Groq'));
    await fireEvent.press(await a.findByText('Schlüssel holen'));
    expect(open).toHaveBeenCalledWith('https://console.groq.com/keys');
    await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'gsk_test');
    await fireEvent.press(a.getByText('Speichern'));
    await screen.findByLabelText('Profil');
    const settings = await deps.repo.getSettings();
    expect(settings.aiConnection).toEqual({ provider: 'groq', model: 'openai/gpt-oss-20b', baseUrl: 'https://api.groq.com/openai/v1' });
    expect(settings.privacyMode).toBe(true);
    expect(deps.aiKey.value).toBe('gsk_test');
    open.mockRestore();
  });
});
