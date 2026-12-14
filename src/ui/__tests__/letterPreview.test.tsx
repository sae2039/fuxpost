/** @file letterPreview.test.tsx — The preview shows the type face and the text size of the layout. */
import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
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
