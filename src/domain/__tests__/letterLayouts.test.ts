/** @file letterLayouts.test.ts — Tests the three letter layouts used for preview, PDF and print. */
import { LETTER_LAYOUTS, renderLetterHtml } from '../letterLayouts';
import { renderDin5008Html } from '../din5008';
import { sampleProfile } from './fixtures';

const DRAFT = { to: 'Firma\nStraße 1', subject: 'Betreff <b>', body: 'Text & mehr' };
const DATE = new Date(2026, 11, 12);

describe('renderLetterHtml', () => {
  it('drei_layouts', () => {
    expect(LETTER_LAYOUTS).toEqual(['din5008', 'modern', 'minimal']);
  });
  it.each(['din5008', 'modern', 'minimal'] as const)('%s_escapt_eingaben', (layout) => {
    const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null);
    expect(html).toContain('Betreff &lt;b&gt;');
    expect(html).toContain('Text &amp; mehr');
    expect(html).not.toContain('<b>');
  });
  it('din5008_wie_bisher', () => {
    expect(renderLetterHtml('din5008', DRAFT, sampleProfile, null, DATE, 'AZ 1')).toBe(renderDin5008Html(DRAFT, sampleProfile, null, DATE, 'AZ 1'));
  });
  it('modern_mit_akzentfarbe', () => {
    expect(renderLetterHtml('modern', DRAFT, sampleProfile, null, DATE, null)).toContain('#F26B1D');
  });
  it('minimal_ohne_ruecksendezeile', () => {
    const html = renderLetterHtml('minimal', DRAFT, sampleProfile, null, DATE, null);
    expect(html).not.toContain('class="return"');
    expect(html).toContain(sampleProfile.name);
  });
});
