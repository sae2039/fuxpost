/** @file printMargins.test.ts — Every printed page keeps a top and bottom margin in every layout and paper (A6). */
import { LETTER_LAYOUTS, renderLetterHtml, type PaperFormat } from '../letterLayouts';
import { PAGE_MARGIN_MM, sheetCss } from '../sheetCss';
import { paperMm } from '../paper';
import { sampleProfile } from './fixtures';

const DRAFT = { to: 'Firma\nStraße 1\n12345 Ort', subject: 'Betreff', body: 'Text' };
const DATE = new Date(2026, 11, 12);
const PAPERS: PaperFormat[] = [{ size: 'a4', orientation: 'portrait' }, { size: 'a5', orientation: 'portrait' }];

describe('Seitenränder beim Druck', () => {
  it('margin_konstante_ist_12mm', () => { expect(PAGE_MARGIN_MM).toBe(12); });
  it.each(PAPERS)('sheetCss_hat_rand_oben_unten_%j', (paper) => {
    expect(sheetCss(paper)).toContain('margin: 12mm 0 12mm 0');
    expect(sheetCss(paper)).not.toMatch(/@page[^}]*margin: 0;/);
  });
  it.each(LETTER_LAYOUTS)('%s_hat_seitenrand_und_blatt_minus_rand', (layout) => {
    for (const paper of PAPERS) {
      const html = renderLetterHtml(layout, DRAFT, sampleProfile, null, DATE, null, paper);
      expect(html).toContain('margin: 12mm 0 12mm 0');
      expect(html).not.toMatch(/@page[^}]*margin: 0;/);
      const height = paperMm(paper).height;
      expect(html).not.toContain(`min-height: ${height}mm`);
    }
  });
});
