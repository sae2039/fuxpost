/** @file translations.test.tsx — Labels, templates, reply options, timeline and toasts follow the app language; stored values stay German (A7–A9, A11, A12). */
import { screen, fireEvent, within, waitFor } from '@testing-library/react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { makeLetter, makeSender, sampleProfile } from '../../domain/__tests__/fixtures';
import { translate } from '../../i18n/translate';
import { encodeEvent, decodeEvent } from '../../domain/eventText';
import type { WorkDraft } from '../../data/letterRepository';

const draft: WorkDraft = {
  id: 'w1', letterId: null, layout: 'din5008', source: { kind: 'own' } as never, updatedAt: new Date(2026, 10, 15, 9, 0).toISOString(),
  content: { to: 'Telko GmbH', subject: 'Kündigung', body: 'Hallo' },
} as never;

describe('write screen in Persian', () => {
  it('write_screen_in_persian', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, language: 'fa' } });
    await deps.repo.saveWorkDraft(draft);
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(translate('fa', 'tab.write')));
    const tab = within(await screen.findByTestId('screen-write'));
    expect(tab.getByText(translate('fa', 'write.myDrafts'))).toBeTruthy();
    expect(tab.getByText(translate('fa', 'template.defect'))).toBeTruthy();
    expect(tab.getByText(translate('fa', 'template.neutrality'))).toBeTruthy();
    expect(tab.getByText(translate('fa', 'draft.delete'))).toBeTruthy();
    expect(tab.queryByText('Meine Entwürfe')).toBeNull();
    expect(tab.queryByText('Mangel melden')).toBeNull();
    expect(tab.queryByText('Entwurf löschen')).toBeNull();
  });
});

describe('reply answers stay German', () => {
  it('reply_answers_stay_german', async () => {
    const deps = await seededDeps({ letters: [makeLetter()], senders: [makeSender()], settings: { profile: sampleProfile, language: 'fa' } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText('Kfz-Steuer 2027'));
    await fireEvent.press(within(await screen.findByTestId('screen-letter')).getByText(translate('fa', 'letter.reply')));
    await fireEvent.press(await screen.findByText(translate('fa', 'reply.installments')));
    expect(screen.getByText(translate('fa', 'q.count'))).toBeTruthy();
    expect(screen.queryByText('In wie vielen Raten?')).toBeNull();
    expect(screen.getByLabelText(translate('fa', 'c.4Raten'))).toBeTruthy();
  });
});

describe('timeline events', () => {
  it('encode_decode_roundtrip_with_pipe_in_value', () => {
    const stored = encodeEvent('event.reply.pdf', { subject: 'A | B' });
    expect(decodeEvent(stored, 'fa')).toBe(translate('fa', 'event.reply.pdf', { subject: 'A | B' }));
  });
  it('legacy_plain_text_stays_readable', () => {
    expect(decodeEvent('Antwort gedruckt: Kündigung', 'fa')).toBe('Antwort gedruckt: Kündigung');
  });
});

describe('new letter in Persian', () => {
  const fa = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate('fa', key, vars);

  it('template_from_translated_example', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, language: 'fa' } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(fa('tab.write')));
    await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText(fa('write.new')));
    await fireEvent.press(await screen.findByText(fa('ex.cancelPhone')));
    // The field shows the translated example, the German text behind it finds the template.
    expect(screen.getByLabelText(fa('newLetter.what')).props.value).toBe(fa('ex.cancelPhone'));
    await fireEvent.press(screen.getByLabelText(fa('common.next')));
    expect(await screen.findByText(fa('newLetter.detected', { name: fa('template.cancellation') }))).toBeTruthy();
  });
  it('template_fields_translated_values_german', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, language: 'fa' } });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(fa('tab.write')));
    await fireEvent.press(within(await screen.findByTestId('screen-write')).getByText(fa('template.cancellation')));
    expect(await screen.findByLabelText(fa('f.company'))).toBeTruthy();
    expect(screen.getByLabelText(fa('f.endDate')).props.value).toBe(fa('f.nextPossible'));
    await fireEvent.changeText(screen.getByLabelText(fa('f.company')), 'Telko GmbH');
    await fireEvent.press(screen.getByLabelText(fa('newLetter.write')));
    const editor = within(await screen.findByTestId('screen-editor'));
    expect(editor.getByDisplayValue(/zum nächstmöglichen Termin/)).toBeTruthy();
  });
});

describe('timeline and send ways', () => {
  it('timeline_translated_and_legacy_kept', async () => {
    const letter = makeLetter();
    const deps = await seededDeps({ letters: [letter], senders: [makeSender()], settings: { profile: sampleProfile, language: 'fa' } });
    await deps.repo.addEvent({ id: 'e1', letterId: letter.id, date: '2026-11-15', kind: 'reply', text: encodeEvent('event.reply.pdf', { subject: 'A | B' }) });
    await deps.repo.addEvent({ id: 'e2', letterId: letter.id, date: '2026-11-15', kind: 'reply', text: 'Antwort gedruckt: Altbestand' });
    await renderApp(deps);
    await fireEvent.press(await screen.findByText(letter.title));
    expect(await screen.findByText(new RegExp(translate('fa', 'event.reply.pdf', { subject: 'A | B' }).replace(/[|]/g, '\\|')))).toBeTruthy();
    expect(screen.getByText(/Antwort gedruckt: Altbestand/)).toBeTruthy();
  });
  it('send_way_labels_translated', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, language: 'fa' } });
    await deps.repo.saveSentDraft({ id: 's1', letterId: null, way: 'pdf', to: 'Telko GmbH', subject: 'Kündigung', body: 'Hallo', sentAt: new Date(2026, 10, 15, 9, 0).toISOString(), layout: 'din5008' });
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(translate('fa', 'tab.archive')));
    expect(await screen.findByText(new RegExp(translate('fa', 'sendWay.pdf')))).toBeTruthy();
  });
});

describe('system dialog and toasts', () => {
  it('toasts_and_native_dialog_use_language', async () => {
    const deps = await seededDeps({ settings: { lockEnabled: true, language: 'fa', lastActiveAt: new Date(2026, 10, 15, 9, 0, 0).getTime() - 6 * 60_000 } });
    deps.biometrics.succeeds = false;
    await renderApp(deps);
    await screen.findByTestId('screen-lock');
    await waitFor(() => expect(deps.biometrics.prompts[0]).toBe(translate('fa', 'lock.prompt')));
  });
});
