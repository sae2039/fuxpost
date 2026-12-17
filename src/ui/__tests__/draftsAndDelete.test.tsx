/** @file draftsAndDelete.test.tsx — Draft survives print/share and restart, sending is a second explicit step, delete letters and replies, original export, change letter details (K1–K9, A3–A5). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender, sampleProfile } from '../../domain/__tests__/fixtures';

const letters = [makeLetter()];
const settings = { profile: sampleProfile };

/** Opens the tax letter, answers it with installments and waits for the editor. */
const openEditorByReply = async () => {
  await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
  await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
  await fireEvent.press(await screen.findByText('Ratenzahlung anfragen'));
  await fireEvent.press(screen.getByLabelText('3 Raten'));
  await fireEvent.press(screen.getByLabelText('Sofort'));
  await fireEvent.press(screen.getByLabelText('Brief schreiben lassen'));
  await screen.findByText('KI-Entwurf · bitte prüfen');
};

describe('K7 A4 A5 draft stays after print', () => {
  it('drucken_zurueck_bleibt_im_editor_mit_text_und_ohne_protokoll', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await renderApp(deps);
    await openEditorByReply();
    await fireEvent.changeText(screen.getByLabelText('Betreff'), 'Mein eigener Betreff');
    await fireEvent.press(screen.getByText('Fertig – drucken oder senden'));
    await fireEvent.press(within(await screen.findByTestId('sheet-send')).getByText('Drucken'));
    expect(await screen.findByText('Hat es geklappt?')).toBeTruthy();
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['print']);
    await fireEvent.press(screen.getByText('Weiter bearbeiten'));
    expect(screen.getByLabelText('Betreff').props.value).toBe('Mein eigener Betreff');
    expect(screen.queryByTestId('screen-sent')).toBeNull();
    expect(await deps.repo.listSentDrafts()).toEqual([]);
    expect((await deps.repo.listWorkDrafts()).map((d) => d.content.subject)).toEqual(['Mein eigener Betreff']);
  });
  it('als_gesendet_ablegen_protokolliert_und_loescht_den_entwurf', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await renderApp(deps);
    await openEditorByReply();
    await fireEvent.press(screen.getByText('Fertig – drucken oder senden'));
    await fireEvent.press(within(await screen.findByTestId('sheet-send')).getByText('Als PDF teilen'));
    await fireEvent.press(await screen.findByText('Als gesendet ablegen'));
    await screen.findByTestId('screen-sent');
    expect(await deps.repo.listSentDrafts()).toHaveLength(1);
    expect(await deps.repo.listWorkDrafts()).toEqual([]);
  });
  it('entwurf_ueberlebt_zurueck_und_ist_am_brief_und_im_schreiben_tab_fortsetzbar', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await renderApp(deps);
    await openEditorByReply();
    await fireEvent.changeText(screen.getByLabelText('Betreff'), 'Bleibt erhalten');
    await fireEvent.press(within(screen.getByTestId('screen-editor')).getByLabelText('Zurück'));
    await waitFor(async () => expect((await deps.repo.listWorkDrafts()).map((d) => d.content.subject)).toEqual(['Bleibt erhalten']));
    await fireEvent.press(within(await screen.findByTestId('screen-reply')).getByLabelText('Zurück'));
    await fireEvent.press(within(await screen.findByTestId('screen-reply')).getByLabelText('Zurück'));
    await fireEvent.press(await screen.findByText('Entwurf fortsetzen'));
    expect((await screen.findByLabelText('Betreff')).props.value).toBe('Bleibt erhalten');
  });
  it('schreiben_tab_listet_entwuerfe_und_loescht_mit_rueckfrage', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    const content = { to: 'Amt\nStraße 1\n12345 Ort', subject: 'Offener Entwurf', body: 'Text' };
    await deps.repo.saveWorkDraft({ id: 'w1', letterId: null, content, layout: 'din5008', source: { kind: 'ai', draft: content }, updatedAt: '2026-11-15T09:00:00.000Z' });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Schreiben'));
    const tab = within(await screen.findByTestId('screen-write'));
    expect(tab.getByText('Offener Entwurf')).toBeTruthy();
    await fireEvent.press(tab.getByLabelText('Entwurf löschen: Offener Entwurf'));
    await fireEvent.press(await screen.findByText('Endgültig löschen'));
    await waitFor(async () => expect(await deps.repo.listWorkDrafts()).toEqual([]));
  });
});

describe('K3 K4 A3 delete a letter', () => {
  it('brief_loeschen_mit_rueckfrage_entfernt_brief_und_antworten_nicht_den_anderen', async () => {
    const deps = await seededDeps({ letters: [makeLetter(), makeLetter({ id: 'l2', title: 'Doppelt gescannt' })], senders: [makeSender()], settings });
    await deps.repo.saveSentDraft({ id: 'd1', letterId: 'l1', way: 'pdf', to: 'A', subject: 'Antwort', body: 'B', sentAt: '2026-11-16T09:00:00.000Z', layout: 'din5008' });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByText('Brief löschen'));
    expect(await deps.repo.getLetter('l1')).not.toBeNull();
    await fireEvent.press(await screen.findByText('Endgültig löschen'));
    await waitFor(async () => expect(await deps.repo.getLetter('l1')).toBeNull());
    expect(await deps.repo.listSentDrafts()).toEqual([]);
    expect(await deps.repo.getLetter('l2')).not.toBeNull();
  });
  it('abbrechen_laesst_den_brief', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByText('Brief löschen'));
    await fireEvent.press(await screen.findByText('Abbrechen'));
    expect(await deps.repo.getLetter('l1')).not.toBeNull();
  });
});

describe('K5 K8 sent letters', () => {
  const sentRow = { id: 'd1', letterId: null, way: 'print' as const, to: 'Frau A\nStraße 1\n12345 Ort', subject: 'Mein Brief', body: 'Inhalt', sentAt: '2026-11-16T09:00:00.000Z', layout: 'modern' as const };
  it('als_entwurf_bearbeiten_oeffnet_editor_mit_vollstaendiger_adresse', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await deps.repo.saveSentDraft(sentRow);
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Archiv'));
    await fireEvent.press(await screen.findByText('Mein Brief'));
    await fireEvent.press(await screen.findByText('Als Entwurf bearbeiten'));
    expect((await screen.findByLabelText('Empfänger (An)')).props.value).toBe('Frau A\nStraße 1\n12345 Ort');
    expect(screen.getByLabelText('Betreff').props.value).toBe('Mein Brief');
    expect(await deps.repo.listSentDrafts()).toHaveLength(1);
    await waitFor(async () => expect((await deps.repo.listWorkDrafts())[0]?.layout).toBe('modern'));
  });
  it('gesendeten_brief_loeschen', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await deps.repo.saveSentDraft(sentRow);
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Archiv'));
    await fireEvent.press(await screen.findByText('Mein Brief'));
    await fireEvent.press(await screen.findByText('Löschen'));
    await fireEvent.press(await screen.findByText('Endgültig löschen'));
    await waitFor(async () => expect(await deps.repo.listSentDrafts()).toEqual([]));
  });
});

describe('S1 K1 K2 original', () => {
  it('teilen_und_speichern_ohne_ocr_text', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://p1.jpg', ocrConfidence: 1 });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByText('Original-Brief'));
    const sheet = within(await screen.findByTestId('sheet-original'));
    await fireEvent.press(sheet.getByText('Teilen'));
    await waitFor(() => expect(deps.output.calls.map((c) => c.kind)).toContain('share'));
    expect(deps.output.calls.find((c) => c.kind === 'pdf')!.arg).not.toContain('Bescheid über die Festsetzung');
    await fireEvent.press(sheet.getByText('Speichern'));
    await waitFor(() => expect(deps.output.saved).toHaveLength(1));
    expect(deps.output.saved[0].dirUri).toBe('content://save-folder');
  });
});

describe('K9 change details', () => {
  it('titel_absender_und_aufgabe_aendern', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByText('Angaben ändern'));
    const sheet = within(await screen.findByTestId('sheet-edit-details'));
    await fireEvent.changeText(sheet.getByLabelText('Titel'), 'Neuer Titel');
    await fireEvent.changeText(sheet.getByLabelText('Absender'), 'Stadtwerke');
    await fireEvent.changeText(sheet.getByLabelText('Aufgabe'), 'Neue Aufgabe');
    await fireEvent.press(sheet.getByText('Speichern'));
    await waitFor(async () => expect((await deps.repo.getLetter('l1'))?.title).toBe('Neuer Titel'));
    expect((await deps.repo.getLetter('l1'))?.todo).toBe('Neue Aufgabe');
  });
});

describe('K6 AI letters can be written again', () => {
  it('neu_generieren_ersetzt_den_text_mit_gespeicherter_anfrage', async () => {
    const connection = { provider: 'openai' as const, model: 'm', baseUrl: null };
    const deps = await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile, aiConnection: connection, privacyMode: false } });
    const content = { to: 'Amt', subject: 'Alt', body: 'Alter Text' };
    await deps.repo.saveWorkDraft({ id: 'w1', letterId: null, content, layout: 'din5008', source: { kind: 'ai', draft: content, request: { description: 'Ich brauche Zeit' } }, updatedAt: '2026-11-15T09:00:00.000Z' });
    deps.ai.response = { to: 'Amt', subject: 'Neu', body: 'Neuer Text' };
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Schreiben'));
    await fireEvent.press(await screen.findByText('Alt'));
    await fireEvent.press(await screen.findByText('Neu generieren (ersetzt den Text)'));
    await waitFor(() => expect(screen.getByLabelText('Betreff').props.value).toBe('Neu'));
    expect(screen.getByLabelText('Brieftext').props.value).toBe('Neuer Text');
    expect(deps.ai.received[0]).toContain('Ich brauche Zeit');
  });
});
