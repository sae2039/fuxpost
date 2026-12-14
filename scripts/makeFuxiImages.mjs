/** @file makeFuxiImages.mjs — Generates the 15 Fuxi pictures with the Gemini image API into assets/fuxi/*.png (run: GEMINI_API_KEY=… node scripts/makeFuxiImages.mjs [pose …] [--force]). The key stays in the environment, never in the project. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_IMAGE_MODEL ?? 'gemini-3.1-flash-image';
if (!KEY) { console.error('GEMINI_API_KEY fehlt (Umgebungsvariable).'); process.exit(1); }

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'fuxi');
mkdirSync(out, { recursive: true });

/** The one character description every picture repeats, so Fuxi looks the same everywhere. */
const CHARACTER = 'Fuxi: an ADULT, wise and trustworthy red fox working as a postman. Slim adult proportions with a pointed snout (not a baby, not chubby), '
  + 'fox-orange fur (#F26B1D), cream-white cheeks and chest, tall pointed ears with dark inner ears, thin round glasses, calm kind half-lidded eyes, a gentle warm smile. '
  + 'Blue postman cap with a small envelope emblem, blue postal jacket, yellow Deutsche-Post-style shoulder bag. '
  + 'Style: friendly flat vector-like illustration with soft shading and clean dark-navy (#1F2A44) outlines, same style as a consistent app mascot set. '
  + 'Plain soft cream background (#FFE9D6), square 1:1 composition, character centered, no text, no watermark.';

/** The 15 poses (file name → scene). */
const POSES = {
  hero: 'Walking along happily and holding out a letter in one hand.',
  scan: 'Holding a smartphone and scanning a letter; a small camera icon and light rays.',
  reading: 'Sitting and reading an opened letter carefully, a small sparkle of understanding.',
  deadline: 'Pointing at a wall calendar page with a red header and a big number 14 and a small ringing alarm clock.',
  reply: 'Sitting at a wooden desk writing a reply letter with a pencil.',
  sort: 'Sorting letters into three coloured folders (blue, green, yellow).',
  done: 'Jumping happily, holding a document with a green check mark. Joyful, celebrating.',
  bike: 'Riding a yellow post bicycle with a basket full of letters.',
  mailbox: 'Putting a letter into a yellow post mailbox on a wooden post.',
  horn: 'Blowing a golden post horn, music notes floating around, eyes closed happily.',
  archive: 'Carrying a stack of colourful archive binders and folders.',
  express: 'Flying on a big white paper plane with speed lines (express mail).',
  giro: 'Holding a payment slip with a QR code in one hand and a gold euro coin in the other, checking carefully.',
  help: 'Standing next to a signpost with an open book in hand, explaining kindly, a question mark bubble.',
  appicon: 'Close-up friendly face portrait filling the frame, framed as an app icon with rounded corners, a small white envelope badge in the lower right corner.',
};

/**
 * Calls the image model once.
 * @param parts Prompt text and optional reference image.
 */
const generate = async (parts) => {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ['IMAGE'] } }),
  });
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const image = (data.candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData ?? p.inline_data);
  const inline = image?.inlineData ?? image?.inline_data;
  if (!inline) throw new Error(`Kein Bild in der Antwort: ${JSON.stringify(data).slice(0, 300)}`);
  return inline.data;
};

const args = process.argv.slice(2);
const force = args.includes('--force');
const wanted = args.filter((a) => !a.startsWith('--'));
const names = wanted.length > 0 ? wanted : Object.keys(POSES);
const masterPath = join(out, 'hero.png');

// "hero" is drawn first and becomes the reference for every other picture.
names.sort((a, b) => (a === 'hero' ? -1 : b === 'hero' ? 1 : 0));
for (const name of names) {
  if (!(name in POSES)) { console.error(`Unbekannte Pose: ${name}`); continue; }
  const file = join(out, `${name}.png`);
  if (existsSync(file) && !force) { console.log(`${name}: schon da (--force überschreibt)`); continue; }
  const parts = [{ text: `${CHARACTER}\nScene: Fuxi ${POSES[name]}` }];
  if (name !== 'hero' && existsSync(masterPath)) {
    parts.unshift({ inline_data: { mime_type: 'image/png', data: readFileSync(masterPath).toString('base64') } });
    parts[1].text = `Use the character in the reference image EXACTLY (same face, glasses, cap, bag, colours, outline style).\n${parts[1].text}`;
  }
  try {
    writeFileSync(file, Buffer.from(await generate(parts), 'base64'));
    console.log(`${name}: ok`);
  } catch (e) {
    console.error(`${name}: Fehler – ${e.message}`);
  }
}
