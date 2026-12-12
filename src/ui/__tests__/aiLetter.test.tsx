/** @file aiLetter.test.tsx — "Fuxi schreibt den Brief (KI)": the AI writes the letter from a short description. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { sampleProfile } from '../../domain/__tests__/fixtures';
import { AiError } from '../../platform/ai/aiErrors';
import type { TestAppDeps } from '../../state/testing/testAppDeps';

const CONNECTION = { provider: 'openai' as const, model: 'gpt-4.1-mini', baseUrl: null };

/**
 * Opens "Neuer Brief", types the description and taps the AI button.
 * @param deps Test dependencies.
 */
const askAi = async (deps: TestAppDeps) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Schreiben'));
  await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
  await fireEvent.changeText(await screen.findByLabelText('Was möchtest du schreiben?'), 'Mein Vermieter soll den Schimmel im Bad beseitigen');
  await fireEvent.press(screen.getByText('Fuxi schreibt den Brief (KI)'));
};

describe('AI letter', () => {
  it('opens the editor with the letter of the AI', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    deps.ai.responses.letter_writing = { to: 'Hausverwaltung Meier', subject: 'Schimmel im Bad', body: 'Sehr geehrte Damen und Herren,\n\nim Bad ist Schimmel.' };
    await askAi(deps);
    const editor = within(await screen.findByTestId('screen-editor'));
    expect(editor.getByLabelText('Empfänger (An)').props.value).toBe('Hausverwaltung Meier');
    expect(editor.getByLabelText('Betreff').props.value).toBe('Schimmel im Bad');
    expect(editor.getByLabelText('Brieftext').props.value).toContain('im Bad ist Schimmel');
    expect(editor.queryByText('Kürzer')).toBeNull();
    expect(deps.ai.received[0]).toContain('Schimmel im Bad');
  });
  it('explains that an AI connection is needed first', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    await askAi(deps);
    expect(await screen.findByText('Dafür braucht Fuxpost eine KI-Verbindung.')).toBeTruthy();
    expect(screen.queryByTestId('screen-editor')).toBeNull();
    await fireEvent.press(screen.getByText('KI verbinden'));
    expect(await screen.findByTestId('screen-aiConnect')).toBeTruthy();
  });
  it('shows the AI error and stays on the page', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION } });
    deps.ai.error = new AiError('auth');
    await askAi(deps);
    expect(await screen.findByText('Der API-Schlüssel wurde abgelehnt. Prüfe ihn beim Anbieter.')).toBeTruthy();
    expect(screen.queryByTestId('screen-editor')).toBeNull();
  });
});
