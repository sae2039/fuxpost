/** @file aiConnection.test.ts — Tests the provider catalogue and the connection form rules. */
import { AI_PROVIDERS, FREE_PROVIDERS, OTHER_PROVIDERS, validateConnection, type AiProvider } from '../aiConnection';

describe('validateConnection', () => {
  it('schluessel_pflicht', () => {
    expect(validateConnection({ provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null }, ' ')).toBe('aiForm.needKey');
  });
  it('custom_ohne_schluessel_ok', () => {
    expect(validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl: 'http://192.168.1.5:11434/v1' }, '')).toBeNull();
  });
  it('custom_url_pflicht', () => {
    expect(validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl: 'ftp://x' }, '')).toBe('aiForm.needUrl');
    expect(validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl: null }, '')).toBe('aiForm.needUrl');
  });
  it('http_nur_im_eigenen_netz', () => {
    const custom = (baseUrl: string) => validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl }, '');
    expect(custom('http://ki.example.com/v1')).toBe('aiForm.needHttps');
    expect(custom('http://8.8.8.8:11434/v1')).toBe('aiForm.needHttps');
    expect(custom('http://192.168.1.5.evil.com/v1')).toBe('aiForm.needHttps');
    expect(custom('https://ki.example.com/v1')).toBeNull();
    for (const ok of ['http://localhost:11434/v1', 'http://127.0.0.1:1/v1', 'http://10.0.0.2/v1', 'http://172.20.1.1/v1', 'http://nas.local:11434/v1', 'http://h:1/v1']) {
      expect(custom(ok)).toBeNull();
    }
  });
  it('modell_pflicht', () => {
    expect(validateConnection({ provider: 'mistral', model: ' ', baseUrl: null }, 'k')).toBe('aiForm.needModel');
  });
  it('gueltig', () => {
    expect(validateConnection({ provider: 'anthropic', model: 'claude-opus-5-5', baseUrl: null }, 'k')).toBeNull();
  });
});

describe('AI_PROVIDERS', () => {
  it('katalog_vollstaendig', () => {
    const ids = Object.keys(AI_PROVIDERS) as AiProvider[];
    expect(ids).toEqual(['mistral', 'openai', 'gemini', 'anthropic', 'custom', 'groq']);
    for (const id of ids) {
      const p = AI_PROVIDERS[id];
      if (id === 'custom') {
        expect(p.keyUrl).toBeNull();
        expect(p.keyRequired).toBe(false);
      } else {
        expect(p.models).toContain(p.defaultModel);
        expect(p.keyUrl).toMatch(/^https:\/\//);
        expect(p.keyRequired).toBe(true);
      }
    }
    expect(AI_PROVIDERS.openai.defaultModel).toBe('gpt-5.4-mini');
    expect(AI_PROVIDERS.mistral.defaultModel).toBe('mistral-small-latest');
    expect(AI_PROVIDERS.gemini.defaultModel).toBe('gemini-3.5-flash-lite');
    expect(AI_PROVIDERS.anthropic.defaultModel).toBe('claude-opus-5-5');
    expect(AI_PROVIDERS.openai.baseUrl).toBe('https://api.openai.com/v1');
    expect(AI_PROVIDERS.mistral.baseUrl).toBe('https://api.mistral.ai/v1');
    expect(AI_PROVIDERS.groq.baseUrl).toBe('https://api.groq.com/openai/v1');
    expect(AI_PROVIDERS.groq.keyUrl).toBe('https://console.groq.com/keys');
    expect(AI_PROVIDERS.groq.defaultModel).toBe('openai/gpt-oss-20b');
  });
  it('free_tier_only_on_free_providers', () => {
    const withTier = (Object.keys(AI_PROVIDERS) as AiProvider[]).filter((id) => AI_PROVIDERS[id].freeTier !== undefined);
    expect(withTier.sort()).toEqual(['gemini', 'groq', 'mistral']);
  });
  it('provider_groups_cover_all', () => {
    const all = [...FREE_PROVIDERS, ...OTHER_PROVIDERS];
    expect(all).toEqual(['groq', 'gemini', 'mistral', 'openai', 'anthropic', 'custom']);
    expect([...all].sort()).toEqual((Object.keys(AI_PROVIDERS) as AiProvider[]).sort());
  });
  it('validate_groq_needs_key', () => {
    const conn = { provider: 'groq' as const, model: 'openai/gpt-oss-20b', baseUrl: 'https://api.groq.com/openai/v1' };
    expect(validateConnection(conn, '')).toBe('aiForm.needKey');
    expect(validateConnection(conn, 'gsk_x')).toBeNull();
  });
});
