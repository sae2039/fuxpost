/** @file letterLayouts.test.ts — Tests the three letter layouts used for preview, PDF and print. */
import { LETTER_LAYOUTS, LAYOUT_LABEL, renderLetterHtml, paperMm, paperPoints, type PaperFormat } from '../letterLayouts';
import { renderDin5008Html } from '../din5008';
import { sampleProfile } from './fixtures';

const DRAFT = { to: 'Firma\nStraße 1', subject: 'Betreff <b>', body: 'Text & mehr' };
const DATE = new Date(2026, 11, 12);

describe('renderLetterHtml', () => {
  it('zwanzig_layouts', () => {
    expect(LETTER_LAYOUTS).toHaveLength(20);
    expect(new Set(LETTER_LAYOUTS).size).toBe(20);
    expect(LETTER_LAYOUTS.slice(0, 3)).toEqual(['din5008', 'modern', 'minimal']);
  });
  it('jedes_layout_hat_label', () => {
    for (const l of LETTER_LAYOUTS) expect(LAYOUT_LABEL[l].length).toBeGreaterThan(2);
  });
  it.each(LETTER_LAYOUTS)('%s_escapt_eingaben', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null);
    expect(html).toContain('Betreff &lt;b&gt;');
    expect(html).toContain('Text &amp; mehr');
    expect(html).not.toContain('<b>');
  });
  it('din5008_wie_bisher', () => {
    expect(renderLetterHtml('din5008', DRAFT, sampleProfile, null, DATE, 'AZ 1')).toBe(renderDin5008Html(DRAFT, sampleProfile, null, DATE, 'AZ 1'));
  });
  it('modern_nicht_orange', () => {
    const html = renderLetterHtml('modern', DRAFT, sampleProfile, null, DATE, null);
    expect(html).not.toContain('#F26B1D');
    expect(html).toContain('#1F4E79');
  });
  it.each(LETTER_LAYOUTS)('%s_zeigt_alle_teile', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, 'M 0 0 L 1 1', DATE, 'AZ 1');
    expect(html).toContain('Firma');
    expect(html).toContain(sampleProfile.name);
    expect(html).toContain('<svg');
  });
  it('kein_layout_ausser_din5008_mit_orangem_kopf', () => {
    for (const l of LETTER_LAYOUTS) expect(renderLetterHtml(l, DRAFT, sampleProfile, null, DATE, null)).not.toContain('#F26B1D');
  });
  it('minimal_ohne_ruecksendezeile', () => {
    const html = renderLetterHtml('minimal', DRAFT, sampleProfile, null, DATE, null);
    expect(html).not.toContain('class="return"');
    expect(html).toContain(sampleProfile.name);
  });
});

describe('Papierformat', () => {
  const A3_QUER: PaperFormat = { size: 'a3', orientation: 'landscape' };
  it('paperMm_masse', () => {
    expect(paperMm({ size: 'a4', orientation: 'portrait' })).toEqual({ width: 210, height: 297 });
    expect(paperMm({ size: 'a4', orientation: 'landscape' })).toEqual({ width: 297, height: 210 });
    expect(paperMm({ size: 'a3', orientation: 'portrait' })).toEqual({ width: 297, height: 420 });
    expect(paperMm(A3_QUER)).toEqual({ width: 420, height: 297 });
  });
  it('paperPoints_fuer_pdf_und_druck', () => {
    expect(paperPoints({ size: 'a4', orientation: 'portrait' })).toEqual({ width: 595, height: 842 });
    expect(paperPoints(A3_QUER)).toEqual({ width: 1191, height: 842 });
  });
  it.each(LETTER_LAYOUTS)('%s_a4_hoch_ist_standard', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null);
    expect(html).toContain('size: A4 portrait');
    expect(html).toBe(renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null, { size: 'a4', orientation: 'portrait' }));
  });
  it.each(LETTER_LAYOUTS)('%s_a3_quer', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null, A3_QUER);
    expect(html).toContain('size: A3 landscape');
    expect(html).not.toContain('size: A4');
  });
  it('din5008_a4_hoch_hat_feste_masse', () => {
    const html = renderLetterHtml('din5008', DRAFT, sampleProfile, null, DATE, null);
    expect(html).toContain('width: 210mm');
    expect(html).toContain('right: 10mm');
  });
  it('din5008_a3_quer_nutzt_420mm', () => {
    expect(renderLetterHtml('din5008', DRAFT, sampleProfile, null, DATE, null, A3_QUER)).toContain('width: 420mm');
  });
  it('neue_vorlagen_ohne_app_orange', () => {
    for (const l of LETTER_LAYOUTS.slice(10)) expect(renderLetterHtml(l, DRAFT, sampleProfile, null, DATE, null)).not.toContain('#F26B1D');
  });
});
