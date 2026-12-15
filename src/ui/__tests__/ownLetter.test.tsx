/** @file ownLetter.test.tsx — New letter written by hand: no AI needed, optional "Korrigieren" and "Ton anpassen", and a tone for the AI-written letter. */
import { screen, fireEvent, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { sampleProfile } from '../../domain/__tests__/fixtures';
import { toneInstruction } from '../../domain/tone';
import type { TestAppDeps } from '../../state/testing/testAppDeps';

const CONNECTION = { provider: 'openai' as const, model: 'gpt-4.1-mini', baseUrl: null };

/** Opens "Neuer Brief" on the tab "Selbst schreiben" and types a text. */
const writeOwn = async (deps: TestAppDeps, body = 'Hallo, ich hab ne Frage') => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Schreiben'));
  await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
  await fireEvent.press(await screen.findByLabelText('Selbst schreiben'));
  await fireEvent.changeText(await screen.findByLabelText('An (Empfänger)'), 'Telefon AG');
  await fireEvent.changeText(screen.getByLabelText('Betreff'), 'Frage');
  await fireEvent.changeText(screen.getByLabelText('Brieftext'), body);
};

describe('selbst schreiben', () => {
  it('oeffnet_den_editor_ohne_ki', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Weiter zum Editor'));
    const editor = within(await screen.findByTestId('screen-editor'));
    expect(editor.getByLabelText('Empfänger (An)').props.value).toBe('Telefon AG');
    expect(editor.getByLabelText('Brieftext').props.value).toBe('Hallo, ich hab ne Frage');
    expect(deps.ai.tasks).toHaveLength(0);
  });
  it('ohne_verbindung_hinweis_statt_ki', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    expect(await screen.findByText('Dafür braucht Fuxpost eine KI-Verbindung.')).toBeTruthy();
    expect(deps.ai.tasks).toHaveLength(0);
  });
  it('korrigieren_zeigt_vorschau_und_uebernimmt', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    deps.ai.responses.letter_revision = { to: 'Telefon AG', subject: 'Frage', body: 'Sehr geehrte Damen und Herren, ich habe eine Frage.' };
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
    expect(screen.getByText('Sehr geehrte Damen und Herren, ich habe eine Frage.')).toBeTruthy();
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Hallo, ich hab ne Frage');
    await fireEvent.press(screen.getByText('Übernehmen'));
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Sehr geehrte Damen und Herren, ich habe eine Frage.');
  });
  it('verwerfen_laesst_den_text_unveraendert', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    deps.ai.responses.letter_revision = { to: 'Telefon AG', subject: 'Frage', body: 'Neuer Text' };
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await fireEvent.press(await screen.findByText('Verwerfen'));
    expect(screen.queryByText('Überarbeiteter Brief')).toBeNull();
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Hallo, ich hab ne Frage');
  });
  it('ton_anpassen_zeigt_fuenf_toene_und_nutzt_den_gewaehlten', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    deps.ai.responses.letter_revision = { to: 'Telefon AG', subject: 'Frage', body: 'Verehrte Damen und Herren' };
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Ton anpassen'));
    for (const name of ['höflich', 'professionell', 'freundlich', 'locker', 'lustig']) expect(screen.getByText(name)).toBeTruthy();
    await fireEvent.press(screen.getByText('höflich'));
    expect(await screen.findByText('Verehrte Damen und Herren')).toBeTruthy();
    expect(deps.ai.tasks[0].name).toBe('letter_revision');
    expect(deps.ai.tasks[0].system).toContain(toneInstruction('polite'));
  });
  it('leerer_text_ruft_keine_ki', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    await writeOwn(deps, '');
    await fireEvent.press(screen.getByText('Korrigieren'));
    expect(await screen.findByText('Bitte schreibe zuerst einen Brieftext.')).toBeTruthy();
    expect(deps.ai.tasks).toHaveLength(0);
  });
});

describe('Übernehmen ersetzt nur den gezeigten Text', () => {
  it('empfaenger_und_betreff_bleiben_wie_getippt', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    deps.ai.responses.letter_revision = { to: 'Andere Firma', subject: 'Anderer Betreff', body: 'Neuer Text' };
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await fireEvent.press(await screen.findByText('Übernehmen'));
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Neuer Text');
    expect(screen.getByLabelText('An (Empfänger)').props.value).toBe('Telefon AG');
    expect(screen.getByLabelText('Betreff').props.value).toBe('Frage');
  });
});

describe('Ton beim KI-Brief', () => {
  it('gewaehlter_ton_geht_an_die_ki', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
    deps.ai.responses.letter_writing = { to: 'Amt', subject: 'Frist', body: 'Hallo Amt' };
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Schreiben'));
    await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
    await fireEvent.changeText(await screen.findByLabelText('Was möchtest du schreiben?'), 'Frist verlängern');
    await fireEvent.press(screen.getByText('lustig'));
    await fireEvent.press(screen.getByText('Fuxi schreibt den Brief (KI)'));
    await screen.findByTestId('screen-editor');
    expect(deps.ai.tasks[0].system).toContain(toneInstruction('funny'));
  });
});
