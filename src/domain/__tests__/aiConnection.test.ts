/** @file aiConnection.test.ts — Tests the provider catalogue and the connection form rules. */
import { AI_PROVIDERS, validateConnection, type AiProvider } from '../aiConnection';

describe('validateConnection', () => {
  it('schluessel_pflicht', () => {
    expect(validateConnection({ provider: 'openai', model: 'gpt-4.1-mini', baseUrl: null }, ' ')).toBe('Bitte gib deinen API-Schlüssel ein.');
  });
  it('custom_ohne_schluessel_ok', () => {
    expect(validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl: 'http://192.168.1.5:11434/v1' }, '')).toBeNull();
  });
  it('custom_url_pflicht', () => {
    expect(validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl: 'ftp://x' }, '')).toBe('Bitte gib eine Adresse mit http:// oder https:// ein.');
    expect(validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl: null }, '')).toBe('Bitte gib eine Adresse mit http:// oder https:// ein.');
  });
  it('http_nur_im_eigenen_netz', () => {
    const custom = (baseUrl: string) => validateConnection({ provider: 'custom', model: 'llama3.1', baseUrl }, '');
    expect(custom('http://ki.example.com/v1')).toBe('Ohne https:// nur im eigenen Netz (z. B. http://192.168.1.5:11434/v1).');
    expect(custom('http://8.8.8.8:11434/v1')).toBe('Ohne https:// nur im eigenen Netz (z. B. http://192.168.1.5:11434/v1).');
    expect(custom('http://192.168.1.5.evil.com/v1')).toBe('Ohne https:// nur im eigenen Netz (z. B. http://192.168.1.5:11434/v1).');
    expect(custom('https://ki.example.com/v1')).toBeNull();
    for (const ok of ['http://localhost:11434/v1', 'http://127.0.0.1:1/v1', 'http://10.0.0.2/v1', 'http://172.20.1.1/v1', 'http://nas.local:11434/v1', 'http://h:1/v1']) {
      expect(custom(ok)).toBeNull();
    }
  });
  it('modell_pflicht', () => {
    expect(validateConnection({ provider: 'mistral', model: ' ', baseUrl: null }, 'k')).toBe('Bitte wähle ein Modell.');
  });
  it('gueltig', () => {
    expect(validateConnection({ provider: 'anthropic', model: 'claude-opus-5-5', baseUrl: null }, 'k')).toBeNull();
  });
});

describe('AI_PROVIDERS', () => {
  it('katalog_vollstaendig', () => {
    const ids = Object.keys(AI_PROVIDERS) as AiProvider[];
    expect(ids).toEqual(['mistral', 'openai', 'gemini', 'anthropic', 'custom']);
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
  });
});
