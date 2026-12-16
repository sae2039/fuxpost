/** @file noHardcodedGerman.test.ts — No German text is written straight into the interface code: everything a person reads comes from the ten dictionaries. */
import path from 'path';
import { scanApp, scanSource } from './germanScan';

const texts = (source: string) => scanSource('x.tsx', source).map((f) => f.text);

describe('German text scanner', () => {
  it.each([
    ['jsx child', '<SectionTitle>Meine Entwürfe</SectionTitle>', 'Meine Entwürfe'],
    ['subtitle template', 'subtitle={`Geändert am ${x}`}', 'Geändert am ${x}'],
    ['question', 'question="Diesen Entwurf endgültig löschen?"', 'Diesen Entwurf endgültig löschen?'],
    ['short accessibility label', 'accessibilityLabel="Unterschriftsfeld"', 'Unterschriftsfeld'],
    ['toast', "showToast('Teilen hat nicht geklappt.')", 'Teilen hat nicht geklappt.'],
    ['native prompt', "authenticate({ promptMessage: 'Fuxpost entsperren' })", 'Fuxpost entsperren'],
    ['table value', "const SEND_WAY_PAST = { pdf: 'als PDF geteilt' };", 'als PDF geteilt'],
    ['run result', "await run((d) => save(d), () => 'Unterschrift gespeichert');", 'Unterschrift gespeichert'],
    ['button label', 'label="Teilen"', 'Teilen'],
  ])('finds %s', (_name, source, expected) => {
    expect(texts(source)).toContain(expected);
  });
  it.each([
    ['dictionary call', "<Button label={t('write.new')} />"],
    ['test id', '<View testID="screen-write" />'],
    ['message key', "showToast(t('toast.saved'))"],
    ['date format', 'placeholder="TT.MM.JJJJ"'],
    ['code literals', "const mode = 'light'; type Way = 'print' | 'pdf';"],
    ['comment', '// Teilen hat nicht geklappt.'],
    ['url', 'placeholder="http://192.168.0.10:11434/v1"'],
  ])('ignores %s', (_name, source) => {
    expect(texts(source)).toEqual([]);
  });
});

describe('the app code', () => {
  it('src_has_no_hardcoded_german', () => {
    const found = scanApp(path.resolve(__dirname, '../../..')).map((f) => `${f.file}:${f.line} [${f.kind}] ${f.text}`);
    expect(found).toEqual([]);
  });
});
