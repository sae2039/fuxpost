/** @file makeIcons.mjs — Renders the app icon PNGs from the SVG sources in assets/ (run: node scripts/makeIcons.mjs). */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const TARGETS = [['icon.svg', 'icon.png'], ['adaptive-icon.svg', 'adaptive-icon.png'], ['splash.svg', 'splash.png']];

for (const [source, target] of TARGETS) {
  const png = new Resvg(readFileSync(join(assets, source)), { fitTo: { mode: 'width', value: 1024 } }).render().asPng();
  writeFileSync(join(assets, target), png);
  console.log(`${target} ${png.length} Bytes`);
}
