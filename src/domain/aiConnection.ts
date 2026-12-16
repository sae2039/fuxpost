/** @file aiConnection.ts — The user's own AI connection: provider catalogue and the rules of the connection form. */
import { isLocalHost, urlHost } from './localHost';
import type { MessageKey } from '../i18n/translate';

/** Supported provider families; "custom" is any OpenAI-compatible server (Ollama, LM Studio, Azure OpenAI …). */
export type AiProvider = 'mistral' | 'openai' | 'gemini' | 'anthropic' | 'custom' | 'groq';

/** The active connection without its key (the key lives only in the Keychain / Keystore). */
export type AiConnection = { provider: AiProvider; model: string; baseUrl: string | null };

/** What the setup assistant shows for one provider. */
type ProviderInfo = {
  label: string;
  /** Message key of the one-line hint. */
  hint: MessageKey;
  keyUrl: string | null;
  defaultModel: string;
  models: string[];
  baseUrl: string | null;
  keyRequired: boolean;
  /** Message key of the note for providers whose free tier needs only a free key (limits apply); undefined for the others. */
  freeTier?: MessageKey;
};

/** Provider catalogue in the order the assistant lists it. */
export const AI_PROVIDERS: Record<AiProvider, ProviderInfo> = {
  mistral: {
    label: 'Mistral',
    hint: 'aiHint.mistral',
    keyUrl: 'https://console.mistral.ai/api-keys',
    defaultModel: 'mistral-small-latest',
    models: ['mistral-small-latest', 'mistral-medium-latest', 'mistral-large-latest'],
    baseUrl: 'https://api.mistral.ai/v1',
    keyRequired: true,
    freeTier: 'ai.freeTier.mistral',
  },
  openai: {
    label: 'OpenAI',
    hint: 'aiHint.openai',
    keyUrl: 'https://platform.openai.com/api-keys',
    defaultModel: 'gpt-5.4-mini',
    models: ['gpt-5.4-mini', 'gpt-5.4-nano', 'gpt-5-mini'],
    baseUrl: 'https://api.openai.com/v1',
    keyRequired: true,
  },
  gemini: {
    label: 'Google Gemini',
    hint: 'aiHint.gemini',
    keyUrl: 'https://aistudio.google.com/apikey',
    defaultModel: 'gemini-3.5-flash-lite',
    models: ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite'],
    baseUrl: null,
    keyRequired: true,
    freeTier: 'ai.freeTier.gemini',
  },
  anthropic: {
    label: 'Anthropic Claude',
    hint: 'aiHint.anthropic',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    defaultModel: 'claude-opus-5-5',
    models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5'],
    baseUrl: null,
    keyRequired: true,
  },
  custom: {
    label: 'Eigener Server',
    hint: 'aiHint.custom',
    keyUrl: null,
    defaultModel: '',
    models: [],
    baseUrl: null,
    keyRequired: false,
  },
  groq: {
    label: 'Groq',
    hint: 'aiHint.groq',
    keyUrl: 'https://console.groq.com/keys',
    defaultModel: 'openai/gpt-oss-20b',
    models: ['openai/gpt-oss-20b', 'openai/gpt-oss-120b'],
    baseUrl: 'https://api.groq.com/openai/v1',
    keyRequired: true,
    freeTier: 'ai.freeTier.groq',
  },
};

/** Providers with a free tier (free key, limits apply), shown first in the assistant. */
export const FREE_PROVIDERS: AiProvider[] = ['groq', 'gemini', 'mistral'];

/** The other providers, shown below the free ones. */
export const OTHER_PROVIDERS: AiProvider[] = ['openai', 'anthropic', 'custom'];

/**
 * Checks the connection form; returns the message key of the problem or null when it may be saved.
 * @param conn Provider, model and (for custom) address. @param key API key as typed.
 */
export const validateConnection = (conn: AiConnection, key: string): MessageKey | null => {
  if (AI_PROVIDERS[conn.provider].keyRequired && !key.trim()) return 'aiForm.needKey';
  if (conn.provider === 'custom' && !/^https?:\/\/\S+$/i.test(conn.baseUrl?.trim() ?? '')) return 'aiForm.needUrl';
  if (conn.provider === 'custom' && /^http:\/\//i.test(conn.baseUrl?.trim() ?? '') && !isLocalHost(urlHost(conn.baseUrl ?? '') ?? '')) return 'aiForm.needHttps';
  if (!conn.model.trim()) return 'aiForm.needModel';
  return null;
};
