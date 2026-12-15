/** @file write.test.tsx — Write tab (S7), replies (K7), new letter with lazy profiling (K8), DIN 5008 preview and sending (K9). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender, sampleProfile } from '../../domain/__tests__/fixtures';
import { NEUTRALITY_NOTE } from '../../domain/templates';

const letters = [makeLetter(), makeLetter({ id: 'l2', title: 'Stromabrechnung', letterType: 'invoice', dueDate: '2026-12-10' })];

/**
 * Opens the tax letter and goes to the reply with installments 3 Raten / Sofort answered.
 */
const replyWithInstallments = async () => {
  await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
  await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
  await fireEvent.press(await screen.findByText('Ratenzahlung anfragen'));
  await fireEvent.press(screen.getByLabelText('3 Raten'));
  await fireEvent.press(screen.getByLabelText('Sofort'));
  await fireEvent.press(screen.getByLabelText('Brief schreiben lassen'));
  await screen.findByText('KI-Entwurf · bitte prüfen');
};

describe('S7 write tab', () => {
  it('shows new letter, open letters to answer and the six templates', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()] }));
    await fireEvent.press(await screen.findByLabelText('Schreiben'));
    const tab = within(await screen.findByTestId('screen-write'));
    expect(tab.getByText('Neuer Brief')).toBeTruthy();
    expect(tab.getByText('Auf einen Brief antworten')).toBeTruthy();
    expect(tab.getByText('Kfz-Steuer 2027')).toBeTruthy();
    expect(tab.getByText('Stromabrechnung')).toBeTruthy();
    ['Kündigung', 'Mangel melden', 'Adressänderung', 'Vollmacht', 'Widerspruch / Einspruch', 'Ratenzahlung'].forEach((t) => expect(tab.getByText(t)).toBeTruthy());
    expect(tab.getByText(NEUTRALITY_NOTE)).toBeTruthy();
  });
});

describe('K7 reply', () => {
  it('offers four options for an assessment and the neutrality note', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
    expect(await screen.findByText('Ratenzahlung anfragen')).toBeTruthy();
    ['Stundung beantragen', 'Rückfrage stellen', 'Einspruch / Widerspruch'].forEach((o) => expect(screen.getByText(o)).toBeTruthy());
    expect(screen.getByText(NEUTRALITY_NOTE)).toBeTruthy();
  });
  it('needs all answers, writes the draft, rewrites it shorter and keeps the answers on back', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
    await fireEvent.press(await screen.findByText('Ratenzahlung anfragen'));
    expect(screen.getByLabelText('Brief schreiben lassen').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByLabelText('3 Raten'));
    await fireEvent.press(screen.getByLabelText('Sofort'));
    expect(screen.getByLabelText('Brief schreiben lassen').props.accessibilityState?.disabled).toBe(false);
    await fireEvent.press(screen.getByLabelText('Brief schreiben lassen'));
    const editor = within(await screen.findByTestId('screen-editor'));
    expect(editor.getByText('KI-Entwurf · bitte prüfen')).toBeTruthy();
    expect(editor.getByLabelText('Betreff').props.value).toBe('Antrag auf Ratenzahlung – KFZ 4711-26');
    expect(editor.getByLabelText('Empfänger (An)').props.value).toContain('Hauptzollamt Düsseldorf');
    const before = editor.getByLabelText('Brieftext').props.value as string;
    expect(before).toContain('in 3 Raten');
    await fireEvent.press(editor.getByText('Kürzer'));
    const after = editor.getByLabelText('Brieftext').props.value as string;
    expect(after.length).toBeLessThan(before.length);
    await fireEvent.press(editor.getByLabelText('Zurück'));
    await waitFor(() => expect(screen.queryByTestId('screen-editor')).toBeNull());
    expect(screen.getByLabelText('3 Raten').props.accessibilityState?.selected).toBe(true);
  });
});

describe('K8 new letter', () => {
  it('detects the template, asks for the sender once and opens the editor', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()] });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Schreiben'));
    await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Neuer Brief'));
    await fireEvent.changeText(await screen.findByLabelText('Was möchtest du schreiben?'), 'Handyvertrag kündigen');
    await fireEvent.press(screen.getByLabelText('Weiter'));
    expect(await screen.findByText('Vorlage erkannt: Kündigung')).toBeTruthy();
    ['Firma', 'Kundennummer', 'Kündigen zum'].forEach((f) => expect(screen.getByLabelText(f)).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('Firma'), 'Telko GmbH');
    await fireEvent.press(screen.getByLabelText('Brief schreiben lassen'));
    expect(await screen.findByText('Dein Absender für den Brief (einmalig)')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Dein Name'), 'Ali E.');
    await fireEvent.changeText(screen.getByLabelText('Straße und Hausnummer'), 'Musterstraße 1');
    await fireEvent.changeText(screen.getByLabelText('PLZ und Ort'), '40822 Mettmann');
    await fireEvent.press(screen.getByText('Speichern und weiter'));
    const editor = within(await screen.findByTestId('screen-editor'));
    expect(editor.getByLabelText('Empfänger (An)').props.value).toBe('Telko GmbH');
    expect((await deps.repo.getSettings()).profile.name).toBe('Ali E.');
    await fireEvent.press(editor.getByLabelText('Zurück'));
    await waitFor(() => expect(screen.queryByTestId('screen-editor')).toBeNull());
    await fireEvent.press(screen.getByLabelText('Brief schreiben lassen'));
    expect(await screen.findByTestId('screen-editor')).toBeTruthy();
    expect(screen.queryByText('Dein Absender für den Brief (einmalig)')).toBeNull();
  });
  it('starts a template directly from the write tab', async () => {
    await renderApp(await seededDeps({ settings: { profile: sampleProfile } }));
    await fireEvent.press(await screen.findByLabelText('Schreiben'));
    await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText('Mangel melden'));
    expect(await screen.findByText('Vorlage erkannt: Mangel melden')).toBeTruthy();
  });
});

describe('reply in own words', () => {
  /** Opens the reply screen of the tax letter. */
  const openReply = async () => {
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText('Antworten'));
  };
  const connection = { provider: 'openai' as const, model: 'gpt-4.1-mini', baseUrl: null };
  it('eigener_text_wird_zum_brief', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile, aiConnection: connection, privacyMode: false } });
    deps.ai.responses.letter_writing = { to: 'Hauptzollamt Düsseldorf', subject: 'Mehr Zeit', body: 'Sehr geehrte Damen und Herren,\n\nich brauche mehr Zeit.' };
    await renderApp(deps);
    await openReply();
    expect(screen.getByLabelText('Brief aus meinem Text schreiben').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(await screen.findByLabelText('Eigene Formulierung'), 'من به زمان بیشتری نیاز دارم');
    await fireEvent.press(screen.getByLabelText('Brief aus meinem Text schreiben'));
    const editor = within(await screen.findByTestId('screen-editor'));
    expect(editor.getByLabelText('Betreff').props.value).toBe('Mehr Zeit');
    expect(deps.ai.received[0]).toContain('من به زمان بیشتری نیاز دارم');
    expect(deps.ai.received[0]).toContain('Kfz-Steuer 2027');
  });
  it('eigener_text_ohne_ki_verbindung', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await openReply();
    await fireEvent.changeText(await screen.findByLabelText('Eigene Formulierung'), 'Ich brauche mehr Zeit');
    await fireEvent.press(screen.getByLabelText('Brief aus meinem Text schreiben'));
    expect(await screen.findByText('Dafür braucht Fuxpost eine KI-Verbindung.')).toBeTruthy();
    expect(screen.queryByTestId('screen-editor')).toBeNull();
  });
  it('vordefinierte_reaktionen_bleiben', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await openReply();
    expect(await screen.findByText('Ratenzahlung anfragen')).toBeTruthy();
  });
});

describe('layout picker', () => {
  it('zehn_vorlagen_mit_vorschau', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    for (const id of ['din5008', 'modern', 'minimal', 'klassisch', 'elegant', 'nordisch', 'kompakt', 'dezent', 'akzentlinie', 'formal']) expect(editor.getByTestId(`layout-${id}`)).toBeTruthy();
    await fireEvent.press(editor.getByTestId('layout-elegant'));
    await fireEvent.press(editor.getByText('Vorschau'));
    expect(editor.getByTestId('preview-elegant')).toBeTruthy();
  });
  it('vorlage_im_profil_als_standard', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText('Profil'));
    await fireEvent.press(await screen.findByLabelText('App'));
    await fireEvent.press(within(await screen.findByTestId('screen-profile')).getByTestId('layout-nordisch'));
    await waitFor(async () => expect((await deps.repo.getSettings()).letterLayout).toBe('nordisch'));
  });
});

describe('paper format', () => {
  it('papier_im_editor_und_beim_senden', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } });
    await renderApp(deps);
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    await fireEvent.press(editor.getByLabelText('A3'));
    await fireEvent.press(editor.getByLabelText('Querformat'));
    await waitFor(async () => expect((await deps.repo.getSettings()).paper).toEqual({ size: 'a3', orientation: 'landscape' }));
    await fireEvent.press(editor.getByText('Fertig – drucken oder senden'));
    await fireEvent.press(within(await screen.findByTestId('sheet-send')).getByText('Als PDF teilen'));
    await fireEvent.press(await screen.findByText('Als gesendet ablegen'));
    await screen.findByTestId('screen-sent');
    expect(deps.output.calls[0].arg).toContain('size: A3 landscape');
  });
  it('zwei_schnelle_tipps_behalten_beide_wahlen', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } });
    const save = deps.repo.saveSettings.bind(deps.repo);
    let release = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    deps.repo.saveSettings = async (st) => { await gate; await save(st); };
    await renderApp(deps);
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    await fireEvent.press(editor.getByLabelText('A3'));
    await fireEvent.press(editor.getByLabelText('Querformat'));
    release();
    await waitFor(async () => expect((await deps.repo.getSettings()).paper).toEqual({ size: 'a3', orientation: 'landscape' }));
  });
  it('fensterhinweis_nur_bei_din5008_a4_hoch', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    await fireEvent.press(editor.getByText('Vorschau'));
    expect(editor.getByText('Passt in einen DIN-lang-Fensterumschlag.')).toBeTruthy();
    await fireEvent.press(editor.getByLabelText('A3'));
    await waitFor(() => expect(editor.queryByText('Passt in einen DIN-lang-Fensterumschlag.')).toBeNull());
  });
  it('zwanzig_vorlagen_in_der_auswahl', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } }));
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    for (const id of ['sachlich', 'business', 'magazin', 'rahmen', 'seitenband', 'tintenblau', 'waldgruen', 'weinrot', 'schreibmaschine', 'grossschrift']) expect(editor.getByTestId(`layout-${id}`)).toBeTruthy();
  });
});

describe('F1 letter layouts', () => {
  it('previews and sends the modern layout', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile } });
    await renderApp(deps);
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    ['DIN 5008', 'Modern', 'Schlicht'].forEach((l) => expect(editor.getByText(l)).toBeTruthy());
    await fireEvent.press(editor.getByText('Modern'));
    await fireEvent.press(editor.getByText('Vorschau'));
    expect(editor.getByTestId('preview-modern')).toBeTruthy();
    await fireEvent.press(editor.getByText('Fertig – drucken oder senden'));
    await fireEvent.press(within(await screen.findByTestId('sheet-send')).getByText('Als PDF teilen'));
    await fireEvent.press(await screen.findByText('Als gesendet ablegen'));
    await screen.findByTestId('screen-sent');
    expect((await deps.repo.listSentDrafts())[0].layout).toBe('modern');
    expect(deps.output.calls[0].arg).toContain('#1F4E79');
  });
  it('starts with the layout chosen last', async () => {
    await renderApp(await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile, letterLayout: 'minimal' } }));
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    await fireEvent.press(editor.getByText('Vorschau'));
    expect(editor.getByTestId('preview-minimal')).toBeTruthy();
  });
});

describe('K9 preview and sending', () => {
  it('previews DIN 5008, shares as PDF, logs it and links it to the letter', async () => {
    const deps = await seededDeps({ letters, senders: [makeSender()], settings: { profile: sampleProfile, signaturePath: 'M0 0 L10 5' } });
    await renderApp(deps);
    await replyWithInstallments();
    const editor = within(screen.getByTestId('screen-editor'));
    await fireEvent.press(editor.getByText('Vorschau'));
    expect(editor.getByText('Ali E. · Musterstraße 1 · 40822 Mettmann')).toBeTruthy();
    expect(editor.getByTestId('signature')).toBeTruthy();
    await fireEvent.press(editor.getByText('Fertig – drucken oder senden'));
    const sheet = within(await screen.findByTestId('sheet-send'));
    ['Drucken', 'Als PDF teilen', 'Als E-Mail senden'].forEach((w) => expect(sheet.getByText(w)).toBeTruthy());
    await fireEvent.press(sheet.getByText('Als PDF teilen'));
    await fireEvent.press(await screen.findByText('Als gesendet ablegen'));
    const sent = within(await screen.findByTestId('screen-sent'));
    expect(sent.getByText('Als DIN-5008-PDF geteilt')).toBeTruthy();
    expect(sent.getByText(/^Hauptzollamt Düsseldorf/)).toBeTruthy();
    expect(sent.getByText('15.11.2026 · 09:00')).toBeTruthy();
    expect(sent.getByText('Antrag auf Ratenzahlung – KFZ 4711-26')).toBeTruthy();
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'share']);
    await fireEvent.press(sent.getByText('Zum Vorgang'));
    const card = within(await screen.findByTestId('screen-letter'));
    expect(await card.findByText('In Arbeit')).toBeTruthy();
    await fireEvent.press(card.getByLabelText('Zurück'));
    await fireEvent.press(await screen.findByLabelText('Archiv'));
    await fireEvent.press(await screen.findByLabelText('Ordner Gesendet'));
    const archive = within(screen.getByTestId('screen-archive'));
    expect(await archive.findByText('1 Treffer')).toBeTruthy();
    expect(archive.getByText('Antrag auf Ratenzahlung – KFZ 4711-26')).toBeTruthy();
  });
});
