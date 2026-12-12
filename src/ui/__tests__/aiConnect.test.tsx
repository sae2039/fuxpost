/** @file aiConnect.test.tsx — Own AI connection: setup assistant, profile section, onboarding step and the preview before the first send. */
import { Linking } from 'react-native';
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { createTestDependencies, type TestAppDeps } from '../../state/testing/testAppDeps';
import { makeLetter, makeSender, probeAnswer, validAnalysis } from '../../domain/__tests__/fixtures';
import { AI_ERROR_MESSAGES } from '../../platform/ai/aiErrors';
import { answeringFetch } from '../../platform/fakes';
import { en } from '../../i18n/en';

/**
 * Fetch fake in the OpenAI format.
 * @param status HTTP status. @param content Model answer.
 */
const answerFetch = (status: number, content: unknown): typeof fetch =>
  (async () => ({ ok: status === 200, status, text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }) } as Response)) as unknown as typeof fetch;

/**
 * Opens the profile and taps "KI verbinden".
 * @param deps Test dependencies.
 */
const openAssistant = async (deps: TestAppDeps) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Profil'));
  await fireEvent.press(await screen.findByText('KI verbinden'));
  return within(await screen.findByTestId('screen-aiConnect'));
};

describe('AI connection assistant', () => {
  it('anbieter_waehlen', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const a = await openAssistant(await seededDeps());
    for (const name of ['Mistral', 'OpenAI', 'Google Gemini', 'Anthropic Claude', 'Eigener Server']) expect(a.getByText(name)).toBeTruthy();
    await fireEvent.press(a.getByText('OpenAI'));
    expect(await a.findByLabelText('API-Schlüssel')).toBeTruthy();
    expect(a.getByLabelText('gpt-5.4-mini').props.accessibilityState?.selected).toBe(true);
    await fireEvent.press(a.getByText('Schlüssel holen'));
    expect(open).toHaveBeenCalledWith('https://platform.openai.com/api-keys');
    open.mockRestore();
  });
  it('eigener_server_felder', async () => {
    const a = await openAssistant(await seededDeps());
    await fireEvent.press(a.getByText('Eigener Server'));
    expect(await a.findByLabelText('Adresse (URL)')).toBeTruthy();
    expect(a.getByLabelText('Modellname')).toBeTruthy();
    expect(a.getByLabelText('API-Schlüssel (optional)')).toBeTruthy();
  });
  it('testen_ok', async () => {
    const deps = await seededDeps();
    deps.fetch = answerFetch(200, probeAnswer());
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('OpenAI'));
    await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'sk-test');
    await fireEvent.press(a.getByText('Verbindung testen'));
    expect(await a.findByText('Verbindung klappt')).toBeTruthy();
  });
  it('speichern_mit_gestoertem_modell', async () => {
    const deps = await seededDeps();
    deps.fetch = answerFetch(404, {});
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('Google Gemini'));
    await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'g-key');
    await fireEvent.press(a.getByText('Speichern'));
    expect(await a.findByText('Das hat nicht geklappt')).toBeTruthy();
    expect(a.getByText(AI_ERROR_MESSAGES.model)).toBeTruthy();
    expect((await deps.repo.getSettings()).aiConnection).toBeNull();
    expect(deps.aiKey.value).toBeNull();
  });
  it('testen_fehler', async () => {
    const deps = await seededDeps();
    deps.fetch = answerFetch(401, {});
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('OpenAI'));
    await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'sk-falsch');
    await fireEvent.press(a.getByText('Verbindung testen'));
    expect(await a.findByText(AI_ERROR_MESSAGES.auth)).toBeTruthy();
  });
  it('speichern_ohne_schluessel', async () => {
    const deps = await seededDeps();
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('OpenAI'));
    await fireEvent.press(await a.findByText('Speichern'));
    expect(await a.findByText('Bitte gib deinen API-Schlüssel ein.')).toBeTruthy();
    expect((await deps.repo.getSettings()).aiConnection).toBeNull();
  });
  it('speichern_und_profil', async () => {
    const deps = await seededDeps();
    deps.fetch = answeringFetch(probeAnswer());
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('OpenAI'));
    await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'sk-test');
    await fireEvent.press(a.getByText('Speichern'));
    const p = within(await screen.findByTestId('screen-profile'));
    expect(await p.findByText('OpenAI · gpt-5.4-mini')).toBeTruthy();
    expect(deps.aiKey.value).toBe('sk-test');
    expect(p.getByText('Ändern')).toBeTruthy();
    await fireEvent.press(p.getByText('Verbindung löschen'));
    await fireEvent.press(await p.findByText('Ja, löschen'));
    expect(await p.findByText('KI verbinden')).toBeTruthy();
    await waitFor(async () => expect((await deps.repo.getSettings()).aiConnection).toBeNull());
    expect(deps.aiKey.value).toBeNull();
  });
});

describe('AI error in the profile', () => {
  it('fehler_im_profil', async () => {
    const deps = await seededDeps({ settings: { aiConnection: { provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null }, aiLastError: AI_ERROR_MESSAGES.auth } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profil'));
    const p = within(await screen.findByTestId('screen-profile'));
    expect(p.getByText(AI_ERROR_MESSAGES.auth)).toBeTruthy();
    expect(p.queryByText('Verbunden')).toBeNull();
  });
  it('fehler_im_profil_in_der_eigenen_sprache', async () => {
    const deps = await seededDeps({ settings: { language: 'en', aiConnection: { provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null }, aiLastError: 'ai.auth' } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profile'));
    const p = within(await screen.findByTestId('screen-profile'));
    expect(p.getByText(en['ai.auth'])).toBeTruthy();
    expect(p.queryByText('ai.auth')).toBeNull();
  });
});

describe('waiting letters after connecting', () => {
  it('vorschau_vor_dem_nachholen', async () => {
    const deps = await seededDeps({ letters: [makeLetter({ status: 'waiting_for_connection', originalText: 'Zahlung auf DE89 3704 0044 0532 0130 00.' })], senders: [makeSender()] });
    deps.ai.response = validAnalysis();
    deps.fetch = answeringFetch(probeAnswer());
    const a = await openAssistant(deps);
    await fireEvent.press(a.getByText('OpenAI'));
    await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'sk-test');
    await fireEvent.press(a.getByText('Speichern'));
    const sheet = within(await screen.findByTestId('sheet-aiPreview'));
    expect(deps.ai.received).toEqual([]);
    await fireEvent.press(sheet.getByText('Senden'));
    await waitFor(async () => expect((await deps.repo.listLetters())[0].status).toBe('open'));
    expect(deps.ai.received[0]).toContain('[IBAN_1]');
  });
});

describe('onboarding', () => {
  it('onboarding_ki_schritt', async () => {
    const deps = await createTestDependencies();
    deps.fetch = answeringFetch(probeAnswer());
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Weiter'));
    expect(screen.queryByText(/Server in der EU/)).toBeNull();
    expect(screen.getByText('Name, Anschrift, IBAN und Kennnummern werden vor dem Senden auf dem Handy durch Platzhalter ersetzt.')).toBeTruthy();
    expect(screen.getByText('Der Text geht nur an die KI, die du selbst verbindest.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    await fireEvent.press(await screen.findByText('KI verbinden'));
    const form = within(await screen.findByTestId('screen-aiConnect'));
    await fireEvent.press(form.getByText('Mistral'));
    await fireEvent.changeText(await form.findByLabelText('API-Schlüssel'), 'mk');
    await fireEvent.press(form.getByText('Speichern'));
    expect(await screen.findByText('Mit Musterbrief ausprobieren')).toBeTruthy();
    expect((await deps.repo.getSettings()).aiConnection?.provider).toBe('mistral');
  });
});

describe('preview before the first send', () => {
  const scan = async () => {
    await fireEvent.press(await screen.findByLabelText('Scannen'));
    await fireEvent.press(await screen.findByText('Kamera'));
    await fireEvent.press(await screen.findByText('Automatisch zuschneiden'));
    await fireEvent.press(await screen.findByText('Fertig (2 Seiten)'));
  };
  const connected = () => seededDeps({ settings: { aiConnection: { provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null } } });

  it('vorschau_erstes_senden', async () => {
    const deps = await connected();
    deps.ocr.text = 'Bescheid. Zahlung auf DE89 3704 0044 0532 0130 00 bis zum 18.11.2026.';
    deps.ai.response = validAnalysis();
    await renderApp(deps);
    await scan();
    const sheet = within(await screen.findByTestId('sheet-aiPreview'));
    expect(sheet.getByText('So geht dein Brief an die KI')).toBeTruthy();
    // The fake scanner returns two pages with the same text.
    expect(sheet.getAllByText('[IBAN_1]').length).toBeGreaterThan(0);
    expect(sheet.queryByText(/DE89 3704/)).toBeNull();
    await fireEvent.press(sheet.getByText('Senden'));
    expect(await screen.findByText('Vorschlag: Auto – stimmt das?')).toBeTruthy();
    expect(deps.ai.received).toHaveLength(1);
    await waitFor(async () => expect((await deps.repo.getSettings()).aiPreviewSeen).toBe(true));
  });
  it('vorschau_nicht_senden', async () => {
    const deps = await connected();
    deps.ai.response = validAnalysis();
    await renderApp(deps);
    await scan();
    await fireEvent.press(within(await screen.findByTestId('sheet-aiPreview')).getByText('Nicht senden'));
    await waitFor(async () => expect((await deps.repo.listLetters())[0]?.status).toBe('waiting_for_connection'));
    expect(deps.ai.received).toEqual([]);
  });
  it('vorschau_nur_einmal', async () => {
    const deps = await seededDeps({ settings: { aiConnection: { provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null }, aiPreviewSeen: true } });
    deps.ai.response = validAnalysis();
    await renderApp(deps);
    await scan();
    expect(await screen.findByText('Vorschlag: Auto – stimmt das?')).toBeTruthy();
    expect(screen.queryByTestId('sheet-aiPreview')).toBeNull();
  });
});
