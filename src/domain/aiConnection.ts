/** @file aiConnection.ts — The user's own AI connection: provider catalogue and the rules of the connection form. */
import { isLocalHost, urlHost } from './localHost';

/** Supported provider families; "custom" is any OpenAI-compatible server (Ollama, LM Studio, Azure OpenAI …). */
export type AiProvider = 'mistral' | 'openai' | 'gemini' | 'anthropic' | 'custom';

/** The active connection without its key (the key lives only in the Keychain / Keystore). */
export type AiConnection = { provider: AiProvider; model: string; baseUrl: string | null };

/** What the setup assistant shows for one provider. */
type ProviderInfo = {
  label: string;
  hint: string;
  keyUrl: string | null;
  defaultModel: string;
  models: string[];
  baseUrl: string | null;
  keyRequired: boolean;
};

/** Provider catalogue in the order the assistant lists it. */
export const AI_PROVIDERS: Record<AiProvider, ProviderInfo> = {
  mistral: {
    label: 'Mistral',
    hint: 'Europäischer Anbieter aus Frankreich.',
    keyUrl: 'https://console.mistral.ai/api-keys',
    defaultModel: 'mistral-small-latest',
    models: ['mistral-small-latest', 'mistral-medium-latest', 'mistral-large-latest'],
    baseUrl: 'https://api.mistral.ai/v1',
    keyRequired: true,
  },
  openai: {
    label: 'OpenAI',
    hint: 'Die Modelle hinter ChatGPT.',
    keyUrl: 'https://platform.openai.com/api-keys',
    defaultModel: 'gpt-5.4-mini',
    models: ['gpt-5.4-mini', 'gpt-5.4-nano', 'gpt-5-mini'],
    baseUrl: 'https://api.openai.com/v1',
    keyRequired: true,
  },
  gemini: {
    label: 'Google Gemini',
    hint: 'Schlüssel kostenlos im Google AI Studio.',
    keyUrl: 'https://aistudio.google.com/apikey',
    defaultModel: 'gemini-3.5-flash-lite',
    models: ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'],
    baseUrl: null,
    keyRequired: true,
  },
  anthropic: {
    label: 'Anthropic Claude',
    hint: 'Claude-Modelle von Anthropic.',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    defaultModel: 'claude-opus-5-5',
    models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
    baseUrl: null,
    keyRequired: true,
  },
  custom: {
    label: 'Eigener Server',
    hint: 'Ollama, LM Studio, Azure OpenAI oder ein anderer OpenAI-kompatibler Dienst.',
    keyUrl: null,
    defaultModel: '',
    models: [],
    baseUrl: null,
    keyRequired: false,
  },
};

/**
 * Checks the connection form; returns a German error message or null when it may be saved.
 * @param conn Provider, model and (for custom) address. @param key API key as typed.
 */
export const validateConnection = (conn: AiConnection, key: string): string | null => {
  if (AI_PROVIDERS[conn.provider].keyRequired && !key.trim()) return 'Bitte gib deinen API-Schlüssel ein.';
  if (conn.provider === 'custom' && !/^https?:\/\/\S+$/i.test(conn.baseUrl?.trim() ?? '')) return 'Bitte gib eine Adresse mit http:// oder https:// ein.';
  if (conn.provider === 'custom' && /^http:\/\//i.test(conn.baseUrl?.trim() ?? '') && !isLocalHost(urlHost(conn.baseUrl ?? '') ?? '')) return 'Ohne https:// nur im eigenen Netz (z. B. http://192.168.1.5:11434/v1).';
  if (!conn.model.trim()) return 'Bitte wähle ein Modell.';
  return null;
};
