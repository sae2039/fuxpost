/** @file fuxi.test.tsx — The mascot in its moods and the app icon files. */
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react-native';
import { Fuxi } from '../icons/Fuxi';
import { FUXI_GALLERY, FUXI_LABEL_KEY, FUXI_MOODS, fuxiSvg, appIconSvg } from '../icons/fuxiArt';
import { translate } from '../../i18n/translate';
import { AppProvider } from '../../state/AppContext';
import { createAppStore } from '../../state/appStore';
import { createTestDependencies } from '../../state/testing/testAppDeps';

const ROOT = path.resolve(__dirname, '../../..');

/**
 * Width and height from the header of a PNG file.
 * @param file Path relative to the project.
 */
const pngSize = (file: string): { w: number; h: number } => {
  const bytes = fs.readFileSync(path.join(ROOT, file));
  expect(bytes.subarray(1, 4).toString('ascii')).toBe('PNG');
  return { w: bytes.readUInt32BE(16), h: bytes.readUInt32BE(20) };
};

describe('Fuxi moods', () => {
  it.each([...FUXI_MOODS, 'guard', 'sad'] as const)('stimmung_%s_hat_eigenes_label', async (mood) => {
    const deps = await createTestDependencies();
    await render(<AppProvider store={createAppStore(deps)} deps={deps}><Fuxi mood={mood} /></AppProvider>);
    expect(screen.getByLabelText(translate('de', FUXI_LABEL_KEY[mood]))).toBeTruthy();
  });
  it('labels_sind_verschieden', () => {
    expect(new Set(FUXI_MOODS.map((m) => translate('de', FUXI_LABEL_KEY[m]))).size).toBe(15);
  });
});

describe('Fuxi SVG art', () => {
  it('galerie_hat_15_verschiedene_varianten', () => {
    expect(FUXI_GALLERY).toHaveLength(15);
    expect(new Set(FUXI_GALLERY.map((g) => g.id)).size).toBe(15);
    expect(new Set(FUXI_GALLERY.map((g) => g.svg)).size).toBe(15);
  });
  it.each(FUXI_GALLERY.map((g) => [g.id, g.svg] as const))('%s_ist_eigenstaendiges_svg_im_modernen_stil', (id, svg) => {
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg.endsWith('</svg>')).toBe(true);
    for (const part of id === 'fuxi-appicon' ? ['#F26B1D', '#FFF4EA'] : ['#F26B1D', '#2E6BD9', '#FFF4EA']) expect(svg).toContain(part);
  });
  it('app_icon_ist_svg_mit_und_ohne_hintergrund', () => {
    expect(appIconSvg({ background: true, scale: 0.7 })).toContain('<rect width="1024"');
    expect(appIconSvg({ background: false, scale: 0.6 })).not.toContain('<rect width="1024"');
    expect(fuxiSvg('hero', 'pure', 'Fuxi bringt deinen Brief')).toContain('aria-label="Fuxi bringt deinen Brief"');
  });
});

describe('stamp icon', () => {
  it('app_icon_hat_schriftzug', () => {
    expect(appIconSvg({ background: true, scale: 0.74 })).toContain('FUXPOST');
    expect(fuxiSvg('appicon')).toContain('FUXPOST');
  });
});

describe('app icon', () => {
  const app = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8')) as { expo: { icon?: string; android?: { adaptiveIcon?: { foregroundImage?: string; backgroundColor?: string } }; splash?: { image?: string } } };
  it('icon_ist_1024_quadrat', () => {
    expect(app.expo.icon).toBe('./assets/icon.png');
    expect(pngSize('assets/icon.png')).toEqual({ w: 1024, h: 1024 });
  });
  it('adaptives_icon_android', () => {
    expect(app.expo.android?.adaptiveIcon?.foregroundImage).toBe('./assets/adaptive-icon.png');
    expect(app.expo.android?.adaptiveIcon?.backgroundColor).toBe('#2A3558');
    expect(pngSize('assets/adaptive-icon.png')).toEqual({ w: 1024, h: 1024 });
  });
  it('quelle_als_svg', () => {
    expect(fs.readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf8')).toContain('<svg');
  });
});
