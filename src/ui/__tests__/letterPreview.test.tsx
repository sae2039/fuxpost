/** @file letterPreview.test.tsx — The preview shows the type face and the text size of the layout. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { LETTER_LAYOUTS } from '../../domain/letterLayouts';
import { LetterPreview } from '../components/LetterPreview';
import type { LetterLayout } from '../../domain/letterLayouts';
import { sampleProfile } from '../../domain/__tests__/fixtures';

const draft = { to: 'Firma', subject: 'Betreff', body: 'Hier steht der Brieftext.' };

const bodyStyle = async (layout: LetterLayout) => {
  await render(<LetterPreview layout={layout} draft={draft} profile={sampleProfile} signaturePath={null} date={new Date(2026, 11, 12)} reference={null} />);
  return StyleSheet.flatten(screen.getByText('Hier steht der Brieftext.').props.style) as { fontFamily?: string; fontSize: number };
};

describe('LetterPreview type', () => {
  it('schreibmaschine_zeigt_feste_schrift', async () => {
    expect((await bodyStyle('schreibmaschine')).fontFamily).toBe('monospace');
  });
  it('grossschrift_ist_groesser_als_sachlich', async () => {
    const large = (await bodyStyle('grossschrift')).fontSize;
    await screen.unmount();
    expect(large).toBeGreaterThan((await bodyStyle('sachlich')).fontSize);
  });
  it('magazin_zeigt_serifenschrift', async () => {
    expect((await bodyStyle('magazin')).fontFamily).toBe('serif');
  });
});

const german = { to: 'Firma\nStraße 1', subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren, ich kündige.' };
const persian = { to: 'Meyer GmbH\nHauptstraße 12a', subject: 'لغو قرارداد', body: 'سلام، لطفاً قرارداد را لغو کنید' };
const profile = { ...sampleProfile, name: 'Meyer GmbH', street: 'Hauptstraße 12a', email: 'info@example.de' };
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style) as Record<string, unknown>;
const textStyle = (text: string) => StyleSheet.flatten(screen.getByText(text).props.style) as Record<string, unknown>;
const show = (layout: LetterLayout, d: typeof german, reference: string | null = null, paper?: { size: 'a4' | 'a5'; orientation: 'portrait' }) =>
  render(<LetterPreview layout={layout} draft={d} profile={profile} signaturePath={null} date={new Date(2026, 11, 12)} reference={reference} paper={paper} />);

describe('LetterPreview direction (independent of the app language)', () => {
  it('german_letter_sender_left_in_persian_ui', async () => {
    await show('din5008', german, 'AZ 1');
    expect(flat('preview-din5008').direction).toBe('ltr');
    for (const line of ['Meyer GmbH', 'Hauptstraße 12a', 'info@example.de']) expect(textStyle(line)).toEqual(expect.objectContaining({ textAlign: 'left' }));
  });
  it('persian_letter_is_rtl', async () => {
    await show('din5008', persian, 'AZ-17/26');
    expect(flat('preview-din5008').direction).toBe('rtl');
    expect(textStyle('info@example.de')).toEqual(expect.objectContaining({ textAlign: 'right' }));
    expect(textStyle(persian.subject)).toEqual(expect.objectContaining({ textAlign: 'right' }));
    expect(flat('preview-din5008-head').direction).toBe('ltr');
  });
  it.each(['a4', 'a5'] as const)('din_window_left_in_rtl_%s', async (size) => {
    await show('din5008', persian, null, { size, orientation: 'portrait' });
    const window = flat('preview-din5008-window');
    expect(window.direction).toBe('ltr');
    expect(window.alignItems ?? 'stretch').not.toBe('flex-end');
    expect(flat('preview-din5008-return').alignSelf).toBe('flex-start');
  });
  it('mixed_script_values_are_separate_lines_in_rtl', async () => {
    await show('din5008', persian, 'AZ-17/26');
    for (const v of ['Meyer GmbH', 'Hauptstraße 12a', 'info@example.de', 'شمارهٔ ارجاع شما: AZ-17/26']) expect(screen.getAllByText(v).length).toBeGreaterThan(0);
  });
  it('reference_label_in_preview', async () => {
    await show('klassisch', german, 'AZ 1');
    expect(screen.getByText(/Ihr Zeichen: AZ 1/)).toBeTruthy();
    await screen.unmount();
    await show('klassisch', { ...german, subject: '', body: 'ا ب ج د' }, 'AZ 1');
    expect(screen.getByText(/Ref\.: AZ 1/)).toBeTruthy();
  });
  it.each([['modern', 'preview-modern'], ['klassisch', 'preview-klassisch'], ['seitenband', 'preview-seitenband']] as const)('%s_follows_start_edge', async (layout, id) => {
    await show(layout, german);
    expect(flat(id).direction).toBe('ltr');
    await screen.unmount();
    await show(layout, persian);
    expect(flat(id).direction).toBe('rtl');
  });
  it('seitenband_accent_on_start_side', async () => {
    await show('seitenband', persian);
    expect(flat('preview-seitenband')).toEqual(expect.objectContaining({ borderStartWidth: 4 }));
    expect(flat('preview-seitenband').borderLeftWidth).toBeUndefined();
  });
  it.each(LETTER_LAYOUTS)('%s_subject_accent_matches_html', async (layout) => {
    await show(layout, german);
    const subject = textStyle('Kündigung');
    if (layout === 'din5008') expect(subject.borderStartWidth).toBeUndefined();
    else expect(subject).toEqual(expect.objectContaining({ borderStartWidth: 3 }));
  });
  it.each(LETTER_LAYOUTS)('%s_no_fixed_right_alignment', async (layout) => {
    await show(layout, german, 'AZ 1');
    for (const t of screen.getAllByText(/\S/)) {
      const st = StyleSheet.flatten(t.props.style) as Record<string, unknown>;
      expect(st.textAlign).not.toBe('right');
    }
  });
  it('modern_stacks_address_and_meta_like_html', async () => {
    await show('modern', german, 'AZ 1');
    expect(screen.getByTestId('preview-modern-meta')).toBeTruthy();
  });
});
