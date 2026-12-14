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
  await fireEvent.press(await screen.findByLabelText('KI'));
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
    await fireEvent.press(await screen.findByLabelText('KI'));
    const p = within(await screen.findByTestId('screen-profile'));
    expect(p.getByText(AI_ERROR_MESSAGES.auth)).toBeTruthy();
    expect(p.queryByText('Verbunden')).toBeNull();
  });
  it('fehler_im_profil_in_der_eigenen_sprache', async () => {
    const deps = await seededDeps({ settings: { language: 'en', aiConnection: { provider: 'openai', model: 'gpt-5.4-mini', baseUrl: null }, aiLastError: 'ai.auth' } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profile'));
    await fireEvent.press(await screen.findByLabelText('AI'));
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

describe('setup', () => {
  it('setup_ki_schritt', async () => {
    const deps = await createTestDependencies();
    deps.fetch = answeringFetch(probeAnswer());
    await deps.account.set({ email: 'a@b.de', provider: 'google', hash: null, salt: null });
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn: true, setupStep: 'privacy', profile: { firstName: 'Ali', lastName: 'E.', street: 'Musterstraße 1', zip: '40822', place: 'Mettmann', name: 'Ali E.', city: '40822 Mettmann', email: '', phone: '' } });
    await renderApp(deps);
    expect(screen.getByText('Name, Anschrift, IBAN und Kennnummern werden vor dem Senden auf dem Handy durch Platzhalter ersetzt.')).toBeTruthy();
    expect(screen.getByText('Der Text geht nur an die KI, die du selbst verbindest.')).toBeTruthy();
    expect(screen.queryByText(/Server in der EU/)).toBeNull();
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByLabelText('Weiter'));
    await fireEvent.press(await screen.findByText('KI verbinden'));
    const form = within(await screen.findByTestId('screen-aiConnect'));
    await fireEvent.press(form.getByText('Mistral'));
    await fireEvent.changeText(await form.findByLabelText('API-Schlüssel'), 'mk');
    await fireEvent.press(form.getByText('Speichern'));
    expect(await screen.findByText('Schritt 5 von 6')).toBeTruthy();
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

/**
 * Fetch fake of an OpenAI-compatible server: GET /models lists the models, POST answers the sample letter
 * unless the model is in `unknown` (then 404) or `chatStatus` is not 200.
 * @param o models listed, unknown models, status of the model list, status and body of failing chat requests.
 */
const serverFetch = (o: { models: string[]; unknown?: string[]; listStatus?: number; chatStatus?: number; chatBody?: string }): typeof fetch =>
  (async (url: string, init: RequestInit) => {
    if ((init.method ?? 'GET') === 'GET') return { ok: (o.listStatus ?? 200) === 200, status: o.listStatus ?? 200, text: async () => JSON.stringify({ data: o.models.map((id) => ({ id })) }) } as Response;
    const model = (JSON.parse(String(init.body)) as { model: string }).model;
    if (o.unknown?.includes(model)) return { ok: false, status: 404, text: async () => '{"error":{"message":"model not found"}}' } as Response;
    if ((o.chatStatus ?? 200) !== 200) return { ok: false, status: o.chatStatus, text: async () => o.chatBody ?? '{}' } as Response;
    return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: JSON.stringify(probeAnswer()) } }] }) } as Response;
  }) as unknown as typeof fetch;

/**
 * Opens the OpenAI form and types a key.
 * @param deps Test dependencies.
 */
const openOpenAiForm = async (deps: TestAppDeps) => {
  const a = await openAssistant(deps);
  await fireEvent.press(a.getByText('OpenAI'));
  await fireEvent.changeText(await a.findByLabelText('API-Schlüssel'), 'sk-test');
  return a;
};

describe('models from the provider server', () => {
  it('modelle_vom_server', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: ['gpt-server-1', 'gpt-server-2', 'text-embedding-x'] });
    const a = await openOpenAiForm(deps);
    const first = await a.findByLabelText('gpt-server-1', {}, { timeout: 3000 });
    expect(first.props.accessibilityState?.selected).toBe(true);
    expect(a.getByLabelText('gpt-server-2').props.accessibilityState?.selected).toBe(false);
    expect(a.queryByLabelText('text-embedding-x')).toBeNull();
    expect(a.queryByLabelText('gpt-5.4-nano')).toBeNull();
    expect(a.getByLabelText('Modellname').props.value).toBe('gpt-server-1');
  });
  it('liste_fehlt_manuell', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: [], listStatus: 401 });
    const a = await openOpenAiForm(deps);
    expect(await a.findByText(/Die Modellliste konnte nicht geladen werden/, {}, { timeout: 3000 })).toBeTruthy();
    expect(a.getByText(/Der API-Schlüssel wurde abgelehnt.*HTTP 401 · api\.openai\.com/)).toBeTruthy();
    expect(a.getByLabelText('Modellname')).toBeTruthy();
  });
  it('speichern_nimmt_funktionierendes_modell', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: ['gpt-old', 'gpt-new'], unknown: ['gpt-old'] });
    const a = await openOpenAiForm(deps);
    await a.findByLabelText('gpt-old', {}, { timeout: 3000 });
    await fireEvent.press(a.getByText('Speichern'));
    await waitFor(async () => expect((await deps.repo.getSettings()).aiConnection?.model).toBe('gpt-new'));
  });
});

describe('result of the connection test', () => {
  it('test_fehler_zeigt_fehlericon', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: [], chatStatus: 401 });
    const a = await openOpenAiForm(deps);
    await fireEvent.press(a.getByText('Verbindung testen'));
    expect(await a.findByTestId('probe-failed')).toBeTruthy();
    expect(a.queryByTestId('probe-ok')).toBeNull();
    expect(a.getByLabelText('Fuxi ist traurig')).toBeTruthy();
  });
  it('test_ok_zeigt_haken', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: [] });
    const a = await openOpenAiForm(deps);
    await fireEvent.press(a.getByText('Verbindung testen'));
    expect(await a.findByTestId('probe-ok')).toBeTruthy();
    expect(a.queryByTestId('probe-failed')).toBeNull();
    expect(a.queryByLabelText('Fuxi ist traurig')).toBeNull();
  });
  it('technik_status_und_host_sichtbar', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: [], chatStatus: 401 });
    const a = await openOpenAiForm(deps);
    await fireEvent.press(a.getByText('Verbindung testen'));
    expect(await a.findByText(/HTTP 401 · api\.openai\.com/)).toBeTruthy();
  });
  it('detail_sichtbar', async () => {
    const deps = await seededDeps();
    deps.fetch = serverFetch({ models: [], chatStatus: 400, chatBody: '{"error":{"message":"Unsupported parameter: foo"}}' });
    const a = await openOpenAiForm(deps);
    await fireEvent.press(a.getByText('Verbindung testen'));
    expect(await a.findByText(/Unsupported parameter: foo/)).toBeTruthy();
  });
});
