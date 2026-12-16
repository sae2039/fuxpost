/** @file rtlArchive.test.tsx — Sent letters keep their writing direction, sheet and text in the archive, whatever language the phone and the app use. */
import { screen, fireEvent, within, act } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { renderApp, seededDeps } from '../testing/renderApp';
import { sampleProfile } from '../../domain/__tests__/fixtures';
import { recordSent } from '../../services/sendService';
import type { SentDraft } from '../../data/letterRepository';
import type { TestAppDeps } from '../../state/testing/testAppDeps';

const GERMAN = { to: 'Telko GmbH\nHauptstraße 12a', subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren,\nhiermit kündige ich.' };
const PERSIAN = { to: 'Meyer GmbH\nHauptstraße 12a\ninfo@example.de', subject: 'لغو قرارداد', body: 'سلام، لطفاً قرارداد را لغو کنید' };

const record = (id: string, d: typeof GERMAN, paper?: SentDraft['paper']): SentDraft => ({
  id, letterId: null, way: 'pdf', ...d, sentAt: new Date(2026, 10, 15, 9, 0).toISOString(), layout: 'din5008', paper,
});

/** Opens the sent letter with the given subject through the archive. */
const openSent = async (deps: TestAppDeps, subject: string) => {
  await renderApp(deps);
  await fireEvent.press(await screen.findByLabelText(/Archiv|بایگانی|archive/i));
  await fireEvent.press(await screen.findByText(subject));
  return within(await screen.findByTestId('screen-sent-letter'));
};

const style = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe('sent letters in the archive', () => {
  it('archive_uses_record_paper', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, language: 'de' } });
    await deps.repo.saveSentDraft(record('s1', GERMAN, { size: 'a5', orientation: 'portrait' }));
    const sent = await openSent(deps, 'Kündigung');
    await act(async () => { fireEvent(sent.getByTestId('preview-paper'), 'layout', { nativeEvent: { layout: { width: 400, height: 10 } } }); });
    expect(style(sent.getByTestId('preview-paper')).minHeight).toBeCloseTo((400 * 210) / 148, 1);
  });
  it('old_record_without_paper_falls_back_to_a4', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, language: 'de' } });
    await deps.repo.saveSentDraft(record('s1', GERMAN));
    const sent = await openSent(deps, 'Kündigung');
    await act(async () => { fireEvent(sent.getByTestId('preview-paper'), 'layout', { nativeEvent: { layout: { width: 400, height: 10 } } }); });
    expect(style(sent.getByTestId('preview-paper')).minHeight).toBeCloseTo((400 * 297) / 210, 1);
  });
  it.each([
    ['persian phone, automatic language', 'fa-IR', undefined],
    ['persian phone, German chosen', 'fa-IR', 'de' as const],
    ['German phone', 'de-DE', undefined],
  ])('editor_to_archive_flow_%s', async (_name, locale, language) => {
    const deps = await seededDeps({ settings: { profile: sampleProfile, ...(language ? { language } : {}) } });
    deps.locale = locale;
    await deps.repo.saveSentDraft(record('s1', GERMAN));
    await deps.repo.saveSentDraft(record('s2', PERSIAN));
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(/Archiv|بایگانی/));
    await fireEvent.press(await screen.findByText(PERSIAN.subject));
    const persian = within(await screen.findByTestId('screen-sent-letter'));
    expect(style(persian.getByTestId('preview-din5008')).direction).toBe('rtl');
    expect(persian.getAllByText('info@example.de', { exact: false }).length).toBeGreaterThan(0);
  });
  it('german_letter_in_persian_app_stays_ltr_with_left_sender', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    deps.locale = 'fa-IR';
    await deps.repo.saveSentDraft(record('s1', GERMAN));
    await renderApp(deps);
    await fireEvent.press(await screen.findByLabelText(/بایگانی/));
    await fireEvent.press(await screen.findByText('Kündigung'));
    const sent = within(await screen.findByTestId('screen-sent-letter'));
    expect(style(sent.getByTestId('preview-din5008')).direction).toBe('ltr');
    expect(style(sent.getByText(sampleProfile.email)).textAlign).toBe('left');
  });
});

describe('stored values', () => {
  it('fields_unchanged_after_save_open_send', async () => {
    const deps = await seededDeps({ settings: { profile: sampleProfile } });
    const saved = await recordSent(deps, { ...PERSIAN, letterId: null }, 'pdf');
    const stored = (await deps.repo.listSentDrafts()).find((r) => r.id === saved.id);
    expect({ to: stored?.to, subject: stored?.subject, body: stored?.body }).toEqual(PERSIAN);
  });
});
