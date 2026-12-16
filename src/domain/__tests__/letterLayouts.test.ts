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

describe('Papier A5 und Ränder', () => {
  const A5: PaperFormat = { size: 'a5', orientation: 'portrait' };
  const A5_QUER: PaperFormat = { size: 'a5', orientation: 'landscape' };
  it('a5_maße', () => {
    expect(paperMm(A5)).toEqual({ width: 148, height: 210 });
    expect(paperMm(A5_QUER)).toEqual({ width: 210, height: 148 });
    expect(paperPoints(A5)).toEqual({ width: 420, height: 595 });
  });
  it.each(LETTER_LAYOUTS)('%s_füllt_das_blatt_in_a4_und_a5', (layout) => {
    const a4 = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null);
    const a5 = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null, A5);
    expect(a4).toContain('width: 210mm');
    expect(a5).toContain('width: 148mm');
    expect(a5).toContain('A5 portrait');
    expect(a5).toContain('box-sizing: border-box');
  });
  it.each(['akzentlinie', 'seitenband'] as const)('%s_ohne_mittigen_rand_und_ohne_negative_höhe', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null, A5_QUER);
    expect(html).not.toContain('margin-left: 12mm');
    const m = /min-height: ([\d.]+)mm/.exec(html);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThan(0);
    expect(Number(m![1])).toBeLessThanOrEqual(148);
  });
  it('a5_schrift_kleiner_als_a4', () => {
    const size = (h: string) => Number(/body \{[^}]*font-size: ([\d.]+)pt/.exec(h)?.[1] ?? 0);
    const a4 = renderLetterHtml('modern', DRAFT, sampleProfile, null, DATE, null);
    const a5 = renderLetterHtml('modern', DRAFT, sampleProfile, null, DATE, null, A5);
    expect(size(a5)).toBeLessThan(size(a4));
  });
});

const PERSIAN = { to: 'Meyer GmbH\nHauptstraße 12a', subject: 'لغو قرارداد', body: 'سلام، لطفاً قرارداد را لغو کنید' };
const GERMAN = { to: 'Firma\nStraße 1', subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren, ich kündige.' };
const css = (html: string): string => /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
const textOf = (html: string): string => html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]+>/g, '');

describe('Richtung der gestalteten Layouts', () => {
  it.each(LETTER_LAYOUTS)('%s_html_dir_and_lang', (layout) => {
    expect(renderLetterHtml(layout, GERMAN, sampleProfile, null, DATE, null)).toMatch(/<html dir="ltr" lang="de">/);
    expect(renderLetterHtml(layout, PERSIAN, sampleProfile, null, DATE, null)).toMatch(/<html dir="rtl" lang="fa">/);
    expect(renderLetterHtml(layout, { to: 'X', subject: '', body: '' }, sampleProfile, null, DATE, null)).not.toContain('lang=');
  });
  it.each(LETTER_LAYOUTS)('%s_no_fixed_right_or_left_edges', (layout) => {
    const style = css(renderLetterHtml(layout, GERMAN, sampleProfile, null, DATE, null));
    expect(style).not.toMatch(/text-align: right/);
    if (layout !== 'din5008') expect(style).not.toMatch(/border-left|padding-left/);
  });
  it('right_header_starts_at_letter_start_and_center_stays', () => {
    expect(css(renderLetterHtml('magazin', GERMAN, sampleProfile, null, DATE, null))).toMatch(/\.head \{ text-align: start;/);
    expect(css(renderLetterHtml('klassisch', GERMAN, sampleProfile, null, DATE, null))).toMatch(/\.head \{ text-align: center;/);
    expect(css(renderLetterHtml('rahmen', GERMAN, sampleProfile, null, DATE, null))).toMatch(/\.head \{ text-align: center;/);
  });
  it('rtl_meta_start', () => {
    const out = renderLetterHtml('nordisch', PERSIAN, sampleProfile, null, DATE, null);
    expect(out).toContain('dir="rtl"');
    expect(css(out)).toMatch(/\.meta \{ text-align: start;/);
  });
  it('side_accent_follows_start', () => {
    expect(css(renderLetterHtml('seitenband', PERSIAN, sampleProfile, null, DATE, null))).toContain('inset-inline-start');
    expect(css(renderLetterHtml('akzentlinie', GERMAN, sampleProfile, null, DATE, null))).toContain('border-inline-start');
  });
  it.each(LETTER_LAYOUTS)('%s_mixed_script_kept', (layout) => {
    const profile = { ...sampleProfile, name: 'Meyer GmbH', street: 'Hauptstraße 12a', email: 'info@example.de' };
    const out = renderLetterHtml(layout, PERSIAN, profile, null, DATE, 'AZ-17/26');
    const plainHeader = ['minimal', 'kompakt', 'sachlich', 'schreibmaschine'].includes(layout); // sender block without e-mail line
    for (const v of ['Meyer GmbH', 'Hauptstraße 12a', plainHeader ? '' : 'info@example.de', 'AZ-17/26']) expect(textOf(out)).toContain(v);
    expect(out).toContain('<bdi>AZ-17/26</bdi>');
  });
  it.each(LETTER_LAYOUTS.filter((l) => l !== 'din5008'))('%s_reference_prefix_per_language', (layout) => {
    expect(textOf(renderLetterHtml(layout, GERMAN, sampleProfile, null, DATE, 'AZ 1'))).toContain('Ihr Zeichen: AZ 1');
    expect(textOf(renderLetterHtml(layout, PERSIAN, sampleProfile, null, DATE, 'AZ 1'))).toContain('شمارهٔ ارجاع شما: AZ 1');
  });
});
