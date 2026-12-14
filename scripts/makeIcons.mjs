/** @file makeIcons.mjs — Writes the app icon SVGs from the Fuxi drawing (src/ui/icons/fuxiArt.ts) and renders the PNGs (run: node scripts/makeIcons.mjs). */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { appIconSvg } from '../src/ui/icons/fuxiArt.ts';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
// The adaptive icon stays inside Android's 66 % safe zone; the splash shows the fox smaller on the cream screen.
const TARGETS = [
  ['icon', { background: true, scale: 0.74 }],
  ['adaptive-icon', { background: false, scale: 0.6 }],
  ['splash', { background: true, scale: 0.5 }],
];

for (const [name, options] of TARGETS) {
  writeFileSync(join(assets, `${name}.svg`), appIconSvg(options));
  const png = new Resvg(readFileSync(join(assets, `${name}.svg`)), { fitTo: { mode: 'width', value: 1024 } }).render().asPng();
  writeFileSync(join(assets, `${name}.png`), png);
  console.log(`${name}.png ${png.length} Bytes`);
}
