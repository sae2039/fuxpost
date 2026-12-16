/** @file reviseLock.test.tsx — While the AI revises a letter the text is locked with a spinner; the lock, the proposal and the typed letter survive view changes, and the AI actions block each other. */
import { screen, fireEvent, waitFor, within, act } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { sampleProfile } from '../../domain/__tests__/fixtures';
import { createAppStore } from '../../state/appStore';
import { AiError } from '../../platform/ai/aiErrors';
import type { TestAppDeps } from '../../state/testing/testAppDeps';

const CONNECTION = { provider: 'openai' as const, model: 'm', baseUrl: null };
const WORKING = 'FuxPost arbeitet …';

/** Holds back the AI's answers until `release` is called. */
const holdAnswers = (deps: TestAppDeps) => {
  let release: () => void = () => undefined;
  deps.ai.hold = new Promise<void>((resolve) => { release = resolve; });
  return () => { release(); deps.ai.hold = null; };
};

/** Opens "Selbst schreiben" and types a letter. */
const writeOwn = async (deps: TestAppDeps, body = 'Hallo, ich hab ne Frage') => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Schreiben'));
  await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
  await fireEvent.press(await screen.findByLabelText('Selbst schreiben'));
  await fireEvent.changeText(await screen.findByLabelText('An (Empfänger)'), 'Telefon AG');
  await fireEvent.changeText(screen.getByLabelText('Betreff'), 'Frage');
  await fireEvent.changeText(screen.getByLabelText('Brieftext'), body);
};

/** Dependencies with a connected AI and a letter-revision answer. */
const aiDeps = async () => {
  const deps = await seededDeps({ settings: { profile: sampleProfile, aiConnection: CONNECTION, privacyMode: false } });
  deps.ai.responses.letter_revision = { to: 'Andere Firma', subject: 'Anderer Betreff', body: 'Neuer Text' };
  return deps;
};

/** Opens the stored AI draft "Alt" in the editor. */
const openStoredAiDraft = async (deps: TestAppDeps) => {
  const content = { to: 'Amt', subject: 'Alt', body: 'Alter Text' };
  await deps.repo.saveWorkDraft({ id: 'w1', letterId: null, content, layout: 'din5008', source: { kind: 'ai', draft: content, request: { description: 'Ich brauche Zeit' } }, updatedAt: '2026-11-15T09:00:00.000Z' });
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Schreiben'));
  await fireEvent.press(await screen.findByText('Alt'));
  await screen.findByTestId('screen-editor');
};

describe('Sperre und Spinner', () => {
  it('textarea_gesperrt_mit_spinner', async () => {
    const deps = await aiDeps();
    const release = holdAnswers(deps);
    await writeOwn(deps);
    await fireEvent(screen.getByLabelText('Brieftext'), 'focus');
    await fireEvent.press(screen.getByText('Korrigieren'));
    await waitFor(() => expect(screen.getByLabelText('Brieftext').props.editable).toBe(false));
    expect(screen.getByTestId('field-busy')).toBeTruthy();
    expect(screen.getAllByText(WORKING).length).toBeGreaterThanOrEqual(2);
    await fireEvent.changeText(screen.getByLabelText('Brieftext'), 'Anderes');
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Hallo, ich hab ne Frage');
    await act(async () => { release(); });
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
    expect(screen.queryByTestId('field-busy')).toBeNull();
    expect(screen.getByLabelText('Brieftext').props.editable).not.toBe(false);
  });
  it('freier_editor_ohne_ki_auftrag_ist_gesperrt', async () => {
    const deps = await aiDeps();
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Weiter zum Editor'));
    const editor = within(await screen.findByTestId('screen-editor'));
    const release = holdAnswers(deps);
    await fireEvent.press(editor.getByText('Korrigieren'));
    await waitFor(() => expect(editor.getByLabelText('Brieftext').props.editable).toBe(false));
    expect(editor.getByTestId('field-busy')).toBeTruthy();
    await act(async () => { release(); });
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
  });
  it('nach_antwort_uebernehmen_ersetzt_nur_den_brieftext', async () => {
    const deps = await aiDeps();
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await fireEvent.press(await screen.findByText('Übernehmen'));
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Neuer Text');
    expect(screen.getByLabelText('An (Empfänger)').props.value).toBe('Telefon AG');
    expect(screen.getByLabelText('Betreff').props.value).toBe('Frage');
  });
  it('leerer_text_und_keine_verbindung_sperren_nicht', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, privacyMode: false } });
    await writeOwn(deps, '');
    await fireEvent.press(screen.getByText('Korrigieren'));
    expect(await screen.findByText('Bitte schreibe zuerst einen Brieftext.')).toBeTruthy();
    expect(screen.queryByTestId('field-busy')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Brieftext'), 'Text');
    await fireEvent.press(screen.getByText('Korrigieren'));
    expect(await screen.findByText('Dafür braucht Fuxpost eine KI-Verbindung.')).toBeTruthy();
    expect(screen.queryByTestId('field-busy')).toBeNull();
  });
  it('fehler_und_timeout_geben_frei_und_zweiter_versuch_klappt', async () => {
    const deps = await aiDeps();
    await writeOwn(deps);
    for (const error of [new AiError('network'), new AiError('timeout')]) {
      deps.ai.error = error;
      await fireEvent.press(screen.getByText('Korrigieren'));
      await waitFor(() => expect(screen.queryByTestId('field-busy')).toBeNull());
      await waitFor(() => expect(deps.ai.tasks.length).toBeGreaterThan(0));
      expect(screen.getByLabelText('Brieftext').props.value).toBe('Hallo, ich hab ne Frage');
      expect(screen.getByLabelText('Brieftext').props.editable).not.toBe(false);
      expect(screen.queryByText('Überarbeiteter Brief')).toBeNull();
    }
    deps.ai.error = null;
    await fireEvent.press(screen.getByText('Korrigieren'));
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
  });
});

describe('gegenseitige Sperre', () => {
  it('zwei_starts_vor_dem_render_ergeben_einen_lauf', async () => {
    const store = createAppStore(await seededDeps());
    const state = store.getState();
    expect([state.startRevise('a'), state.startRevise('a'), state.startRevise('b')]).toEqual([true, false, false]);
    state.finishRevise({ body: 'x' });
    expect(store.getState().revise).toEqual({ owner: null, result: { owner: 'a', body: 'x', tone: undefined } });
    expect(store.getState().startRevise('b')).toBe(true);
    expect(store.getState().revise.result).toBeNull();
  });
  it('doppeltipp_loest_eine_anfrage_aus', async () => {
    const deps = await aiDeps();
    const release = holdAnswers(deps);
    await writeOwn(deps);
    const chip = screen.getByText('Korrigieren');
    await fireEvent.press(chip);
    await fireEvent.press(chip);
    await act(async () => { release(); });
    await screen.findByText('Überarbeiteter Brief');
    expect(deps.ai.tasks).toHaveLength(1);
  });
  it('korrigieren_sperrt_ton_und_neu_generieren_und_umgekehrt', async () => {
    const deps = await aiDeps();
    deps.ai.responses.letter_writing = { to: 'Amt', subject: 'Neu', body: 'Neuer Entwurf' };
    await openStoredAiDraft(deps);
    const release = holdAnswers(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await waitFor(() => expect(screen.getByTestId('field-busy')).toBeTruthy());
    expect(screen.getByLabelText('Ton anpassen').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByLabelText('Neu generieren (ersetzt den Text)').props.accessibilityState.disabled).toBe(true);
    await act(async () => { release(); });
    await screen.findByText('Überarbeiteter Brief');
    const releaseAgain = holdAnswers(deps);
    await fireEvent.press(screen.getByText('Neu generieren (ersetzt den Text)'));
    await waitFor(() => expect(screen.getByLabelText('Fuxi überarbeitet …').props.accessibilityState.disabled).toBe(true));
    await act(async () => { releaseAgain(); });
    await waitFor(() => expect(screen.queryByTestId('field-busy')).toBeNull());
  });
  it('ton_waehlen_hat_dieselbe_sperre_und_vorschau', async () => {
    const deps = await aiDeps();
    const release = holdAnswers(deps);
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Ton anpassen'));
    await fireEvent.press(screen.getByText('höflich'));
    await waitFor(() => expect(screen.getByLabelText('Brieftext').props.editable).toBe(false));
    expect(screen.getByLabelText('lustig').props.accessibilityState.disabled).toBe(true);
    await act(async () => { release(); });
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
  });
  it('frueherer_vorschlag_ist_beim_naechsten_lauf_weg', async () => {
    const deps = await aiDeps();
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await screen.findByText('Überarbeiteter Brief');
    const release = holdAnswers(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await waitFor(() => expect(screen.queryByText('Überarbeiteter Brief')).toBeNull());
    expect(screen.queryByText('Übernehmen')).toBeNull();
    await act(async () => { release(); });
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
  });
});

describe('Schaltfläche der Überarbeitung', () => {
  it('chip_zeigt_busy_nur_im_lauf_und_ist_danach_vor_uebernehmen_wieder_bedienbar', async () => {
    const deps = await aiDeps();
    const release = holdAnswers(deps);
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await waitFor(() => expect(screen.getByLabelText('Fuxi überarbeitet …').props.accessibilityState.disabled).toBe(true));
    await act(async () => { release(); });
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
    expect(screen.queryByLabelText('Fuxi überarbeitet …')).toBeNull();
    expect(screen.getByLabelText('Korrigieren').props.accessibilityState.disabled).not.toBe(true);
    expect(screen.getByText('Übernehmen')).toBeTruthy();
  });
});

describe('Wechsel der Ansicht', () => {
  it('eingaben_sperre_und_vorschlag_ueberleben_den_tabwechsel', async () => {
    const deps = await aiDeps();
    const release = holdAnswers(deps);
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await waitFor(() => expect(screen.getByTestId('field-busy')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Mit KI'));
    await act(async () => { release(); });
    await fireEvent.press(screen.getByLabelText('Selbst schreiben'));
    expect(screen.getByLabelText('An (Empfänger)').props.value).toBe('Telefon AG');
    expect(screen.getByLabelText('Betreff').props.value).toBe('Frage');
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Hallo, ich hab ne Frage');
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
    await fireEvent.press(screen.getByText('Übernehmen'));
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Neuer Text');
    expect(deps.ai.tasks).toHaveLength(1);
  });
  it('sperre_bleibt_beim_wechsel_zurueck_waehrend_der_lauf_haengt', async () => {
    const deps = await aiDeps();
    const release = holdAnswers(deps);
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await waitFor(() => expect(screen.getByTestId('field-busy')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Mit KI'));
    await fireEvent.press(screen.getByLabelText('Selbst schreiben'));
    expect(screen.getByTestId('field-busy')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Fuxi überarbeitet …'));
    expect(deps.ai.tasks).toHaveLength(1);
    await act(async () => { release(); });
    await screen.findByText('Überarbeiteter Brief');
  });
  it('editor_vorschau_und_zurueck_behaelt_lauf_und_vorschlag', async () => {
    const deps = await aiDeps();
    await writeOwn(deps);
    await fireEvent.press(screen.getByText('Weiter zum Editor'));
    const release = holdAnswers(deps);
    await fireEvent.press(within(await screen.findByTestId('screen-editor')).getByText('Korrigieren'));
    await waitFor(() => expect(screen.getByTestId('field-busy')).toBeTruthy());
    await fireEvent.press(screen.getByText('Vorschau'));
    await act(async () => { release(); });
    await fireEvent.press(screen.getByText('Bearbeiten'));
    expect(await screen.findByText('Überarbeiteter Brief')).toBeTruthy();
    expect(deps.ai.tasks).toHaveLength(1);
  });
});

describe('Neu generieren', () => {
  it('neu_generieren_behaelt_waehrenddessen_getippte_felder', async () => {
    const deps = await aiDeps();
    deps.ai.responses.letter_writing = { to: 'Neues Amt', subject: 'Neu', body: 'Neuer Entwurf' };
    await openStoredAiDraft(deps);
    const release = holdAnswers(deps);
    await fireEvent.press(screen.getByText('Neu generieren (ersetzt den Text)'));
    await waitFor(() => expect(screen.getByTestId('field-busy')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Betreff'), 'Mein Betreff');
    await act(async () => { release(); });
    await waitFor(() => expect(screen.getByLabelText('Brieftext').props.value).toBe('Neuer Entwurf'));
    expect(screen.getByLabelText('Betreff').props.value).toBe('Mein Betreff');
    expect(screen.getByLabelText('Empfänger (An)').props.value).toBe('Neues Amt');
  });
  it('neu_generieren_verwirft_einen_alten_vorschlag', async () => {
    const deps = await aiDeps();
    deps.ai.responses.letter_writing = { to: 'Amt', subject: 'Neu', body: 'Neuer Entwurf' };
    await openStoredAiDraft(deps);
    await fireEvent.press(screen.getByText('Korrigieren'));
    await screen.findByText('Überarbeiteter Brief');
    await fireEvent.press(screen.getByText('Neu generieren (ersetzt den Text)'));
    await waitFor(() => expect(screen.getByLabelText('Brieftext').props.value).toBe('Neuer Entwurf'));
    expect(screen.queryByText('Überarbeiteter Brief')).toBeNull();
    expect(screen.queryByText('Übernehmen')).toBeNull();
  });
});
