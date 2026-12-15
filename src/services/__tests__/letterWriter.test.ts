/** @file letterWriter.test.ts — Tests the AI-written letter from a short description. */
import { reviseLetterWithAi, writeLetterWithAi } from '../letterWriter';
import { createServiceTestDeps } from '../testing/testDeps';
import { AiError } from '../../platform/ai/aiErrors';

const PROFILE = { firstName: '', lastName: '', zip: '', place: '', name: 'Anna Beispiel', street: 'Lindenweg 3', city: '40822 Mettmann', email: '', phone: '' };

const setup = async (privacyMode: boolean) => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), privacyMode, profile: PROFILE, aiConnection: { provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null } });
  return deps;
};

describe('writeLetterWithAi', () => {
  it('liefert_den_brief_der_ki', async () => {
    const deps = await setup(false);
    deps.ai.response = { to: 'Telefon AG', subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren,\n\nich kündige.\n\nMit freundlichen Grüßen\nAnna Beispiel' };
    expect(await writeLetterWithAi(deps, 'Handyvertrag kündigen')).toEqual({ to: 'Telefon AG', subject: 'Kündigung', body: expect.stringContaining('ich kündige') });
    expect(deps.ai.tasks[0].name).toBe('letter_writing');
    expect(deps.ai.received[0]).toContain('Handyvertrag kündigen');
  });
  it('datenschutz_schwaerzt_und_setzt_zurueck', async () => {
    const deps = await setup(true);
    deps.ai.response = { to: 'Vermieter', subject: 'Mangel', body: 'Mit freundlichen Grüßen\n[NAME_1]' };
    const draft = await writeLetterWithAi(deps, 'Ich, Anna Beispiel, habe Schimmel im Bad');
    expect(deps.ai.received[0]).not.toContain('Anna');
    expect(deps.ai.received[0]).toContain('[NAME_1]');
    expect(draft.body).toContain('Anna Beispiel');
  });
  it('antwort_schickt_geschwaerzten_briefkontext', async () => {
    const deps = await setup(true);
    deps.ai.response = { to: 'Stadt', subject: 'Antwort', body: 'Mit freundlichen Grüßen\n[NAME_1]' };
    const draft = await writeLetterWithAi(deps, 'Ich brauche mehr Zeit', { title: 'Mahnung für Anna Beispiel', text: 'Frau Anna Beispiel, Aktenzeichen 4711/Ab, zahlen Sie bis 15.01.2027' });
    expect(deps.ai.received[0]).toContain('Mahnung für [NAME_1]');
    expect(deps.ai.received[0]).toContain('Ich brauche mehr Zeit');
    expect(deps.ai.received[0]).toContain('15.01.2027');
    expect(deps.ai.received[0]).not.toContain('Anna');
    expect(deps.ai.received[0]).not.toContain('4711/Ab');
    expect(draft.body).toContain('Anna Beispiel');
  });
  it('eigener_text_in_fremder_sprache', async () => {
    const deps = await setup(false);
    deps.ai.response = { to: 'Amt', subject: 'Frist', body: 'Sehr geehrte Damen und Herren' };
    await writeLetterWithAi(deps, 'من به زمان بیشتری نیاز دارم', { title: 'Mahnung', text: 'Zahlen Sie bis morgen' });
    expect(deps.ai.received[0]).toContain('من به زمان بیشتری نیاز دارم');
    expect(deps.ai.received[0]).toContain('Zahlen Sie bis morgen');
  });
  it('ohne_verbindung_fehler', async () => {
    const deps = await setup(false);
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiConnection: null });
    const e = await writeLetterWithAi(deps, 'x').then(() => null, (err: unknown) => err);
    expect((e as AiError).kind).toBe('noConnection');
    expect(deps.ai.received).toEqual([]);
  });
  it('falsches_format_fehler', async () => {
    const deps = await setup(false);
    deps.ai.response = { to: 'A' };
    const e = await writeLetterWithAi(deps, 'x').then(() => null, (err: unknown) => err);
    expect((e as AiError).kind).toBe('invalid');
  });
});

describe('reviseLetterWithAi', () => {
  const DRAFT = { to: 'Telefon AG', subject: 'Kündigung', body: 'Hallo, ich bin Anna Beispiel und kündige.' };
  it('liefert_den_ueberarbeiteten_entwurf', async () => {
    const deps = await setup(false);
    deps.ai.response = { to: 'Telefon AG', subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren, ich kündige.' };
    expect(await reviseLetterWithAi(deps, DRAFT, 'correct')).toEqual({ to: 'Telefon AG', subject: 'Kündigung', body: 'Sehr geehrte Damen und Herren, ich kündige.' });
    expect(deps.ai.tasks[0].name).toBe('letter_revision');
  });
  it('datenschutz_schwaerzt_und_setzt_zurueck', async () => {
    const deps = await setup(true);
    deps.ai.response = { to: 'Telefon AG', subject: 'Kündigung', body: 'Mit freundlichen Grüßen\n[NAME_1]' };
    const draft = await reviseLetterWithAi(deps, DRAFT, 'tone', 'polite');
    expect(deps.ai.received[0]).not.toContain('Anna');
    expect(deps.ai.received[0]).toContain('[NAME_1]');
    expect(draft.body).toContain('Anna Beispiel');
  });
  it('ohne_verbindung_fehler', async () => {
    const deps = await setup(false);
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), aiConnection: null });
    await expect(reviseLetterWithAi(deps, DRAFT, 'correct')).rejects.toBeInstanceOf(AiError);
  });
  it('leerer_text_ruft_keine_ki', async () => {
    const deps = await setup(false);
    await expect(reviseLetterWithAi(deps, { ...DRAFT, body: '   ' }, 'correct')).rejects.toMatchObject({ key: 'letter.emptyText' });
    expect(deps.ai.tasks).toHaveLength(0);
  });
});
