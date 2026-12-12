/** @file userErrorToast.test.ts — Tests that errors with a message key reach the toast in the user's language. */
import { createAppStore } from '../appStore';
import { createTestDependencies } from '../testing/testAppDeps';
import { UserError } from '../../domain/userError';
import { registerDictionary } from '../../i18n/translate';
import { de } from '../../i18n/de';
import { AiError } from '../../platform/ai/aiErrors';

const loaded = async (language: 'de' | 'en' | null) => {
  const deps = await createTestDependencies();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, lockEnabled: false, language });
  const store = createAppStore(deps);
  await store.getState().load();
  return { deps, store };
};

describe('run with UserError', () => {
  it('toast_in_eingestellter_sprache', async () => {
    registerDictionary('en', { 'scanner.unreachable': 'Scanner {host} does not answer.' });
    const { store } = await loaded('en');
    await store.getState().run(async () => { throw new UserError('scanner.unreachable', { host: '10.0.0.9' }); });
    expect(store.getState().toast).toBe('Scanner 10.0.0.9 does not answer.');
  });
  it('ai_fehler_ueber_schluessel', async () => {
    const { store } = await loaded('de');
    await store.getState().run(async () => { throw new AiError('auth'); });
    expect(store.getState().toast).toBe(de['ai.auth']);
  });
  it('sprache_aus_geraet_wenn_nicht_gesetzt', async () => {
    const { store } = await loaded(null);
    expect(store.getState().language()).toBe('de');
  });
});
