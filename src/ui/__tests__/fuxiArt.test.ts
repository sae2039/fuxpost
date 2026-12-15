/** @file fuxiArt.test.ts — The mascot and the app icon in the round postcard style (Nr. 31). */
import { FUXI_MOODS, fuxiSvg, appIconSvg } from '../icons/fuxiArt';

const ALL = [...FUXI_MOODS, 'guard', 'sad'] as const;
const ROUND_HEAD = 'M80 46 C58 46';

describe('fuxiArt round style', () => {
  it.each(ALL)('all_moods_render_%s', (mood) => {
    const svg = fuxiSvg(mood);
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    expect(svg).not.toMatch(/NaN|undefined/);
  });
  it('reading_has_no_question_mark', () => {
    expect(fuxiSvg('reading')).not.toContain('?');
  });
  it('moods_differ', () => {
    expect(new Set(ALL.map((m) => fuxiSvg(m))).size).toBe(ALL.length);
  });
  it('round_head_on_the_mascot', () => {
    expect(fuxiSvg('hero')).toContain(ROUND_HEAD);
    expect(fuxiSvg('hero')).not.toContain('#FF8A3D');
  });
  it('appicon_is_postcard', () => {
    const icon = appIconSvg({ background: true, scale: 0.74 });
    expect(icon).toContain('FUXPOST');
    expect(icon).toContain('stroke-dasharray');
    expect(icon).toContain(ROUND_HEAD);
  });
});
