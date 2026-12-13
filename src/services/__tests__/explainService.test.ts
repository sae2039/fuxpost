/** @file explainService.test.ts — Tests the explanation of a stored letter in another language. */
import { explainInLanguage } from '../explainService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter } from '../../domain/__tests__/fixtures';
import { AiError } from '../../platform/ai/aiErrors';

const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: { firstName: '', lastName: '', zip: '', place: '', name: 'Anna Beispiel', street: 'Lindenweg 3', city: '40822 Mettmann', email: '', phone: '' } });
  await deps.repo.saveLetter(makeLetter({ originalText: 'Sehr geehrte Frau Anna Beispiel, bitte zahlen.' }));
  return deps;
};

describe('explainInLanguage', () => {
  it('speichert_erklaerung_in_neuer_sprache', async () => {
    const deps = await setup();
    deps.ai.response = { explanationNative: 'You must pay, [NAME_1].', todoNative: 'Pay.' };
    await explainInLanguage(deps, 'l1', 'en');
    expect(deps.ai.tasks[0].name).toBe('letter_explanation');
    expect(deps.ai.tasks[0].system).toContain('Englisch');
    expect(deps.ai.received[0]).not.toContain('Anna');
    expect(await deps.repo.getLetter('l1')).toMatchObject({ explanationNative: 'You must pay, Anna Beispiel.', todoNative: 'Pay.', nativeLanguage: 'en' });
  });
  it('ki_fehler_laesst_brief_unveraendert', async () => {
    const deps = await setup();
    deps.ai.error = new AiError('auth');
    await expect(explainInLanguage(deps, 'l1', 'en')).rejects.toBeInstanceOf(AiError);
    expect((await deps.repo.getLetter('l1'))?.nativeLanguage).toBeNull();
  });
});
