/** @file sentLetterOutput.test.tsx — A sent letter in the archive can be printed, shared as PDF, saved as PDF and mailed again; the original sheet prints and handles cancel and empty states (S2, K2, K3, S1). */
import { screen, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender, sampleProfile } from '../../domain/__tests__/fixtures';

/** Opens the archive entry "Mein Brief". */
const openSent = async () => {
  const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()], settings: { profile: sampleProfile } });
  await deps.repo.saveSentDraft({ id: 's1', letterId: null, way: 'pdf', to: 'Amt', subject: 'Mein Brief', body: 'Sehr geehrte Damen und Herren', sentAt: '2026-11-10T10:00:00.000Z', layout: 'din5008' });
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText('Archiv'));
  await fireEvent.press(await screen.findByText('Mein Brief'));
  return { deps, sent: within(await screen.findByTestId('screen-sent-letter')) };
};

describe('sent letter output buttons', () => {
  it('print_opens_the_print_dialog_without_a_new_log_entry', async () => {
    const { deps, sent } = await openSent();
    await fireEvent.press(sent.getByText('Drucken'));
    await waitFor(() => expect(deps.output.calls.map((c) => c.kind)).toEqual(['print']));
    expect(await deps.repo.listSentDrafts()).toHaveLength(1);
  });
  it('share_pdf_and_email', async () => {
    const { deps, sent } = await openSent();
    await fireEvent.press(sent.getByText('Als PDF teilen'));
    await waitFor(() => expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'share']));
    await fireEvent.press(sent.getByText('Als E-Mail senden'));
    await waitFor(() => expect(deps.output.calls.map((c) => c.kind)).toContain('email'));
  });
  it('save_pdf_writes_into_the_chosen_folder_and_cancel_shows_no_toast', async () => {
    const { deps, sent } = await openSent();
    await fireEvent.press(sent.getByText('Als PDF speichern'));
    await waitFor(() => expect(deps.output.saved).toHaveLength(1));
    expect(deps.output.saved[0]).toMatchObject({ dirUri: 'content://save-folder', name: 'Brief-Mein Brief-2026-11-10.pdf' });
    deps.picker.saveFolder = null;
    await fireEvent.press(sent.getByText('Als PDF speichern'));
    await new Promise((r) => setTimeout(r, 20));
    expect(deps.output.saved).toHaveLength(1);
    expect(screen.queryByText('Speichern hat nicht geklappt.')).toBeNull();
  });
});

describe('original sheet', () => {
  /** Opens the original sheet of a letter with the given number of pages. */
  const openOriginal = async (pageCount: number) => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()], settings: { profile: sampleProfile } });
    for (let n = 1; n <= pageCount; n += 1) await deps.repo.savePage({ id: `p${n}`, letterId: 'l1', number: n, imagePath: `file://p${n}.jpg`, ocrConfidence: 1 });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(await screen.findByText('Original-Brief'));
    return { deps, sheet: within(await screen.findByTestId('sheet-original')) };
  };
  it('print_prints_all_pages', async () => {
    const { deps, sheet } = await openOriginal(2);
    await fireEvent.press(sheet.getByText('Drucken'));
    await waitFor(() => expect(deps.output.calls.map((c) => c.kind)).toEqual(['print']));
  });
  it('empty_state_without_pages_has_no_output_buttons', async () => {
    const { sheet } = await openOriginal(0);
    expect(sheet.getByText('Kein Scan vorhanden')).toBeTruthy();
    expect(sheet.queryByText('Teilen')).toBeNull();
    expect(sheet.queryByText('Drucken')).toBeNull();
    expect(sheet.queryByText('Speichern')).toBeNull();
  });
  it('save_cancel_shows_no_toast', async () => {
    const { deps, sheet } = await openOriginal(1);
    deps.picker.saveFolder = null;
    await fireEvent.press(sheet.getByText('Speichern'));
    await new Promise((r) => setTimeout(r, 20));
    expect(deps.output.saved).toEqual([]);
    expect(screen.queryByText(/Gespeichert:/)).toBeNull();
    expect(screen.queryByText('Speichern hat nicht geklappt.')).toBeNull();
  });
  it('unreadable_page_shows_the_error_and_outputs_nothing', async () => {
    const { deps, sheet } = await openOriginal(2);
    deps.files.missing.add('file://p2.jpg');
    await fireEvent.press(sheet.getByText('Teilen'));
    expect(await screen.findByText('Eine Seite des Briefs lässt sich nicht lesen. Es wurde nichts ausgegeben.')).toBeTruthy();
    expect(deps.output.calls).toEqual([]);
  });
});
