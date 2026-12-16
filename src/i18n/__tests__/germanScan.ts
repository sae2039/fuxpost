/** @file germanScan.ts — Finds German texts that are written straight into the code of the interface (they must come from the dictionaries instead). */
import fs from 'fs';
import path from 'path';

/** One suspicious text: file, line and the text itself. */
export type Finding = { file: string; line: number; text: string; kind: string };

/** Attributes whose text a person reads or hears. */
const ATTRIBUTES = 'label|title|subtitle|question|placeholder|accessibilityLabel|accessibilityHint|text|promptMessage|message|hint|description';

/** Plain German words that give a text away even without an umlaut. */
const GERMAN_WORDS = /\b(der|die|das|den|dem|des|und|oder|nicht|mit|für|ein|eine|einen|ist|sind|wird|werden|hat|haben|Brief|Briefe|Entwurf|Entwürfe|löschen|Speichern|Abbrechen|Löschen|Teilen|Frist|Absender|Fehler|Meine|Dein|Deine|bitte|noch|kein|keine|auf|aus|bei|nach|zum|zur|vom|wurde|geklappt|gespeichert|gesendet|Seite|Schreiben|Hinweis)\b/;

/** Capitalised phrases that are names or technical values, not texts of the interface. */
const CODE_PHRASE = /^(Bearer |Basic |Content-|Application\/|Fuxpost|FuxPost|Google |OpenAI|Anthropic|Android|Documents)/;

/** German texts that are stored data, the content of a letter or a developer message, with the reason why they stay. */
export const ALLOWED_DATA: Record<string, string> = {
  'Neuer Brief': 'stored title of a letter that waits for the AI; the analysis replaces it',
  'Behörden': 'stored folder name; shown through the folder.* keys',
  'Brief': 'file name part of the exported original',
  'Unbekannter Absender': 'stored name of a sender the analysis could not read',
  'AppProvider fehlt': 'developer error, never shown to a person',
  'RootNavigationProvider fehlt': 'developer error, never shown to a person',
  'Network request failed': 'English message of the network layer',
  'Arial, Helvetica, sans-serif': 'font list',
  'FUXPOST': 'lettering inside the drawing of the app icon',
  'Brief nicht gefunden: x': 'developer error, never shown to a person',
  'Stadtwerke Musterstadt GmbH, Hauptstraße 1, 12345 Musterstadt': 'invented probe letter sent to the AI',
  'Rechnung Nr. 2026-0815 vom 10.12.2026': 'invented probe letter sent to the AI',
  'Sehr geehrte Kundin, sehr geehrter Kunde,': 'invented probe letter sent to the AI',
  'für Ihren Stromverbrauch im November berechnen wir 42,10 €. Bitte überweisen Sie den Betrag bis zum 15.01.2027.': 'invented probe letter sent to the AI',
  'Mit freundlichen Grüßen, Ihre Stadtwerke Musterstadt': 'invented probe letter sent to the AI',
};

/** Texts that are formats or examples, not words. */
const ALLOWED = [/^TT\.MM\.JJJJ$/, /^[\d.,:/ -]+$/, /^https?:\/\//, /^[a-z]+(\.[A-Za-z0-9]+)+$/];

/**
 * True when the text is something to translate: it has letters, is no key, format or code-like word.
 * @param text A string literal.
 */
const isTranslatable = (text: string): boolean => {
  const t = text.trim();
  if (!/\p{L}{2}/u.test(t)) return false;
  if (ALLOWED.some((re) => re.test(t)) || t in ALLOWED_DATA) return false;
  return /^\p{Lu}/u.test(t) || /\s/.test(t) || /[äöüßÄÖÜ]/.test(t);
};

/**
 * True when a literal found anywhere in the code looks German.
 * @param text A string literal.
 */
const looksGerman = (text: string): boolean => {
  const t = text.trim();
  if (/[äöüßÄÖÜ]/.test(t) || GERMAN_WORDS.test(t)) return true;
  // A capitalised sentence or phrase (capital letter, lower-case letters, a space or a closing mark) is prose, not an identifier.
  return /^\p{Lu}\p{Ll}+/u.test(t) && (/\s/.test(t) || /[.!?…:]$/.test(t)) && !CODE_PHRASE.test(t);
};

/** Removes comments, so words in them are not taken for texts. */
const stripComments = (src: string): string => src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:])\/\/[^\n]*/g, (_m, p: string) => p);

const lineOf = (src: string, index: number): number => src.slice(0, index).split('\n').length;

/** Detectors: pattern and which group holds the text. */
const DETECTORS: { kind: string; re: RegExp; groups: number[]; german?: boolean; inner?: boolean }[] = [
  { kind: 'attribute', re: new RegExp(`\\b(?:${ATTRIBUTES})=(?:"([^"]*)"|\\{'([^']*)'\\}|\\{\`([^\`]*)\`\\})`, 'g'), groups: [1, 2, 3] },
  { kind: 'attribute-object', re: new RegExp(`\\b(?:${ATTRIBUTES}|promptMessage|cancelLabel|fallbackLabel|reason):\\s*(?:'([^']*)'|"([^"]*)"|\`([^\`]*)\`)`, 'g'), groups: [1, 2, 3] },
  { kind: 'toast', re: /\b(?:showToast|toast)\(\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/g, groups: [1, 2, 3] },
  { kind: 'jsx-text', re: /(?<![=\-])>([^<>{}=;()\n]*\p{L}[^<>{}=;()\n]*)<\/?[A-Za-z]/gu, groups: [1] },
  { kind: 'run-result', re: /\brun\([^\n]*?,\s*\(\w*\)\s*=>\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/g, groups: [1, 2, 3] },
  { kind: 'table', re: /\bconst\s+\w*(?:LABEL|PAST|TEXT|NOTE|MESSAGE|NAME|TITLE)\w*\b[^=\n]*=\s*\{([^}]*)\}/g, groups: [1], inner: true },
  { kind: 'template', re: /`([^`\\]*)`/g, groups: [1], german: true },
  { kind: 'literal', re: /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g, groups: [1, 2], german: true },
];

/**
 * Findings of one source text.
 * @param file Name for the report. @param source Source code.
 */
export const scanSource = (file: string, source: string): Finding[] => {
  const src = stripComments(source);
  const seen = new Set<string>();
  const out: Finding[] = [];
  for (const d of DETECTORS) {
    for (const m of src.matchAll(d.re)) {
      const raw = d.groups.map((g) => m[g]).find((v) => v !== undefined);
      if (raw === undefined) continue;
      const texts = d.inner ? [...raw.matchAll(/:\s*(?:'([^']*)'|"([^"]*)")/g)].map((x) => x[1] ?? x[2] ?? '') : [raw];
      for (const text of texts) {
      const line = lineOf(src, m.index ?? 0);
      if (!isTranslatable(text.replace(/\$\{[^}]*\}/g, 'x'))) continue;
      if (d.german && !looksGerman(text)) continue;
      const lineText = src.split('\n')[line - 1] ?? '';
      if (/^\s*import\b|testID=|\bkey=|from '/.test(lineText) && d.kind === 'literal') continue;
      const id = `${line}:${text}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ file, line, text, kind: d.kind });
      }
    }
  }
  return out;
};

/**
 * All source files below a folder, without tests and test helpers.
 * @param dir Folder.
 */
const listSources = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return ['__tests__', 'testing'].includes(e.name) ? [] : listSources(p);
  return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && e.name !== 'fakes.ts' ? [p] : [];
});

/**
 * Scans the interface code of the app.
 * @param root Project root.
 */
export const scanApp = (root: string): Finding[] =>
  ['src/ui', 'src/state', 'src/services', 'src/platform']
    .flatMap((d) => listSources(path.join(root, d)))
    .flatMap((f) => scanSource(path.relative(root, f).replace(/\\/g, '/'), fs.readFileSync(f, 'utf8')));
