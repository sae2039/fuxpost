/** @file fuxi.test.tsx — The mascot in its moods and the app icon files. */
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react-native';
import { Fuxi } from '../icons/Fuxi';
import { FuxiFamily } from '../icons/FuxiFamily';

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
  it.each(['hero', 'reading', 'guard', 'sad'] as const)('stimmung_%s_hat_eigenes_label', async (mood) => {
    await render(<Fuxi mood={mood} />);
    expect(screen.getByLabelText({ hero: 'Fuxi hält deinen Brief im Blick', reading: 'Fuxi liest deinen Brief', guard: 'Fuxi hält Wache', sad: 'Fuxi ist traurig' }[mood])).toBeTruthy();
  });
  it('familie_mit_babyfuchs_und_brief', async () => {
    await render(<FuxiFamily size={120} />);
    expect(screen.getByLabelText('Fuxi und sein Baby bringen einen Brief')).toBeTruthy();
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
    expect(app.expo.android?.adaptiveIcon?.backgroundColor).toBe('#FFF4EA');
    expect(pngSize('assets/adaptive-icon.png')).toEqual({ w: 1024, h: 1024 });
  });
  it('quelle_als_svg', () => {
    expect(fs.readFileSync(path.join(ROOT, 'assets/icon.svg'), 'utf8')).toContain('<svg');
  });
});
