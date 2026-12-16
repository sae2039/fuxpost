/** @file AiConnectScreen.tsx — Assistant that connects the user's own AI: choose a provider, get a key, pick a model, test, save. */
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useDeps } from '../../state/AppContext';
import { AI_PROVIDERS, FREE_PROVIDERS, OTHER_PROVIDERS, validateConnection, type AiConnection, type AiProvider } from '../../domain/aiConnection';
import { ConnectionTestError, saveAiConnection, testAiConnection } from '../../services/aiConnectionService';
import { listModels } from '../../platform/ai/listModels';
import { AI_ERROR_MESSAGES, AiError } from '../../platform/ai/aiErrors';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText } from '../components/Screen';
import { Button, IconButton } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { useErrorText, useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';
import { TYPE } from '../theme/tokens';

/** Brand colour and initial of each hosted provider; an own server gets the server icon. */
const BRAND: Record<Exclude<AiProvider, 'custom'>, { color: string; initial: string }> = {
  mistral: { color: '#FA520F', initial: 'M' },
  openai: { color: '#10A37F', initial: 'O' },
  gemini: { color: '#4285F4', initial: 'G' },
  anthropic: { color: '#D97757', initial: 'A' },
  groq: { color: '#F55036', initial: 'Q' },
};

/** Result of "Verbindung testen". */
type Probe = { state: 'idle' } | { state: 'busy' } | { state: 'ok' } | { state: 'failed'; message: string; detail: string | null; tech: string | null };

/**
 * Round badge in the colour of the provider with its initial (own server: server icon).
 * @param props provider and size.
 */
export const ProviderBadge = ({ provider, size = 44 }: { provider: AiProvider; size?: number }) => {
  const c = useTheme();
  if (provider === 'custom') {
    return (
      <View style={[styles.badge, { width: size, height: size, borderRadius: size / 3, backgroundColor: c.tint }]}>
        <Icon name={'server' satisfies IconName} color={c.tintText} size={size / 2} />
      </View>
    );
  }
  const { color, initial } = BRAND[provider];
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 3, backgroundColor: color }]}>
      <Text accessible={false} style={{ color: '#FFFFFF', fontSize: size / 2, fontWeight: '800' }}>{initial}</Text>
    </View>
  );
};

/**
 * One large provider card: badge, name, hint and (for providers with a free tier) the free-key note.
 * @param props Provider and onPick.
 */
const ProviderCard = ({ provider, onPick }: { provider: AiProvider; onPick: (p: AiProvider) => void }) => {
  const c = useTheme();
  const t = useT();
  const info = AI_PROVIDERS[provider];
  return (
    <Pressable
      onPress={() => onPick(provider)}
      accessibilityRole="button"
      accessibilityLabel={`${info.label}. ${t(info.hint)}`}
      style={({ pressed }) => [styles.providerCard, { backgroundColor: c.card, borderColor: c.border, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      <ProviderBadge provider={provider} />
      <View style={styles.providerText}>
        <Text style={[styles.providerName, { color: c.text }]}>{info.label}</Text>
        <Text style={[styles.providerHint, { color: c.muted }]} numberOfLines={2}>{t(info.hint)}</Text>
        {info.freeTier ? <Text style={[styles.providerHint, { color: c.traffic.green.fg }]}>{t(info.freeTier)}</Text> : null}
      </View>
      <Icon name="chevronRight" color={c.muted} />
    </Pressable>
  );
};

/**
 * Step 1: provider cards in two groups, the free ones first.
 * @param props onPick with the chosen provider.
 */
const ProviderList = ({ onPick }: { onPick: (p: AiProvider) => void }) => {
  const c = useTheme();
  const t = useT();
  return (
    <>
      <View style={styles.intro}>
        <Fuxi mood="help" size={150} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('ai.which')}</Text>
        <BodyText muted>{t('ai.ownAccount')}</BodyText>
      </View>
      <Text accessibilityRole="header" style={[styles.step, { color: c.text }]}>{t('ai.freeStart')}</Text>
      {FREE_PROVIDERS.map((p) => <ProviderCard key={p} provider={p} onPick={onPick} />)}
      <Text accessibilityRole="header" style={[styles.step, { color: c.text }]}>{t('ai.otherProviders')}</Text>
      {OTHER_PROVIDERS.map((p) => <ProviderCard key={p} provider={p} onPick={onPick} />)}
    </>
  );
};

/**
 * Three steps to a free key and the note about limits and privacy; only for providers with a free tier.
 * @param props Provider.
 */
const FreeStepsCard = ({ provider }: { provider: AiProvider }) => {
  const c = useTheme();
  const t = useT();
  if (!AI_PROVIDERS[provider].freeTier) return null;
  return (
    <Card>
      <Text style={[styles.step, { color: c.text }]}>{t('ai.freeSteps.title')}</Text>
      <BodyText>{t('ai.freeSteps.1')}</BodyText>
      <BodyText>{t('ai.freeSteps.2')}</BodyText>
      <BodyText>{t('ai.freeSteps.3')}</BodyText>
      <Text style={[styles.help, { color: c.muted }]}>{t('ai.freeNote')}</Text>
    </Card>
  );
};

/**
 * Address of an own server.
 * @param props value and change handler.
 */
const ServerCard = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const c = useTheme();
  const t = useT();
  return (
    <Card>
      <TextField label={t('ai.url')} value={value} onChangeText={onChange} placeholder="http://192.168.0.10:11434/v1" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
      <Text style={[styles.help, { color: c.muted }]}>{t('ai.urlHelp')}</Text>
    </Card>
  );
};

/**
 * Where to get the key, and the hidden key field with a show/hide button.
 * @param props Provider, typed key, change handler, and whether a key is already stored.
 */
const KeyCard = ({ provider, value, onChange, stored }: { provider: AiProvider; value: string; onChange: (v: string) => void; stored: boolean }) => {
  const c = useTheme();
  const t = useT();
  const info = AI_PROVIDERS[provider];
  const [visible, setVisible] = useState(false);
  return (
    <Card>
      {info.keyUrl ? (
        <>
          <Text style={[styles.step, { color: c.text }]}>{t('ai.keyHow')}</Text>
          <BodyText muted>{t('ai.keyHowText')}</BodyText>
          <Button label={t('ai.getKey')} variant="secondary" icon="key" onPress={() => void Linking.openURL(info.keyUrl ?? '')} />
        </>
      ) : null}
      <View style={styles.keyRow}>
        <View style={styles.keyField}>
          <TextField
            label={info.keyRequired ? t('ai.apiKey') : t('ai.apiKeyOptional')}
            value={value}
            onChangeText={onChange}
            placeholder={stored ? t('ai.keyStored') : undefined}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <IconButton icon={visible ? 'eyeOff' : 'eye'} label={visible ? t('ai.hideKey') : t('ai.showKey')} onPress={() => setVisible(!visible)} />
      </View>
      <Text style={[styles.help, { color: c.muted }]}>{t('ai.keyNeverBackup')}</Text>
    </Card>
  );
};

/** Most model chips shown at once; the free field stays for any other name. */
const MAX_MODEL_CHIPS = 12;

/** Model list of the provider's server. */
type ModelList = { models: string[]; state: 'idle' | 'loading' | 'ok' | 'failed'; reason?: string };

/**
 * Model chips (from the server when loaded, else the suggestions) with the free model field.
 * @param props Provider, model, change handler and the model list state.
 */
const ModelCard = ({ provider, value, onChange, list }: { provider: AiProvider; value: string; onChange: (v: string) => void; list: ModelList }) => {
  const c = useTheme();
  const t = useT();
  const models = list.state === 'ok' && list.models.length > 0 ? list.models : AI_PROVIDERS[provider].models;
  const shown = [...new Set([...models.slice(0, MAX_MODEL_CHIPS), ...(models.includes(value) ? [value] : [])])];
  return (
    <Card>
      <Text style={[styles.step, { color: c.text }]}>{t('ai.modelLabel')}</Text>
      {list.state === 'loading' ? <Text style={[styles.help, { color: c.muted }]}>{t('ai.modelsLoading')}</Text> : null}
      {list.state === 'failed' ? <Text style={[styles.help, { color: c.muted }]}>{`${t('ai.modelListFailed')}${list.reason ? ` ${list.reason}` : ''}`}</Text> : null}
      {shown.length > 0 ? (
        <View style={styles.chips}>
          {shown.map((m) => <Chip key={m} label={m} selected={value === m} onPress={() => onChange(m)} />)}
        </View>
      ) : null}
      <TextField label={t('ai.modelName')} value={value} onChangeText={onChange} autoCapitalize="none" autoCorrect={false} placeholder={provider === 'custom' ? t('ai.modelExample') : undefined} />
    </Card>
  );
};

/** How long typing must pause before the model list is asked for. */
const LIST_DELAY_MS = 400;

/**
 * Loads the model list of the provider once the key (or the server address) is there; the first model is chosen unless the user chose one.
 * @param conn Connection as typed. @param typedKey Key as typed. @param stored True when a key is already stored. @param onFirst Called with the first model.
 */
const useModelList = (conn: AiConnection, typedKey: string, stored: boolean, onFirst: (model: string) => void): ModelList => {
  const deps = useDeps();
  const [list, setList] = useState<ModelList>({ models: [], state: 'idle' });
  const { provider, baseUrl } = conn;
  useEffect(() => {
    const info = AI_PROVIDERS[provider];
    const ready = provider === 'custom' ? /^https?:\/\/\S+$/i.test(baseUrl?.trim() ?? '') : Boolean(typedKey.trim()) || stored;
    if (!ready) { setList({ models: [], state: 'idle' }); return undefined; }
    let cancelled = false;
    const timer = setTimeout(() => {
      setList((l) => ({ ...l, state: 'loading' }));
      void (async () => {
        try {
          const key = typedKey.trim() || (stored ? (await deps.aiKey.get()) ?? '' : '');
          const models = await listModels({ provider, model: '', baseUrl: provider === 'custom' ? baseUrl : info.baseUrl }, key, deps.fetch);
          if (cancelled) return;
          setList({ models, state: 'ok' });
          if (models.length > 0) onFirst(models[0]);
        } catch (e) {
          if (!cancelled) setList({ models: [], state: 'failed', reason: modelListReason(e) });
        }
      })();
    }, LIST_DELAY_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [provider, baseUrl, typedKey, stored]);
  return list;
};

/**
 * Short reason why the model list failed.
 * @param e What was thrown.
 */
const modelListReason = (e: unknown): string | undefined =>
  e instanceof AiError ? `${AI_ERROR_MESSAGES[e.kind]}${e.tech ? ` (${e.tech})` : ''}` : undefined;

/**
 * Provider answer and technical line of a failed probe.
 * @param props Failed probe and its text colour.
 */
const ProbeDetails = ({ detail, tech, color }: { detail: string | null; tech: string | null; color: string }) => {
  const t = useT();
  return (
    <>
      {detail ? <Text style={[styles.help, { color }]}>{t('ai.providerAnswer', { detail })}</Text> : null}
      {tech ? <Text style={[styles.help, { color }]}>{t('ai.technical', { detail: tech })}</Text> : null}
    </>
  );
};

/**
 * Title line of the probe result: icon and "works" or "failed".
 * @param props Success flag and text colour.
 */
const ProbeHead = ({ ok, color }: { ok: boolean; color: string }) => {
  const t = useT();
  return (
    <View style={styles.resultHead}>
      <Icon name={ok ? 'check' : 'alert'} color={color} size={20} />
      <Text style={[styles.resultTitle, { color }]}>{ok ? t('ai.probeOk') : t('ai.probeFailed')}</Text>
    </View>
  );
};

/**
 * Result card of "Verbindung testen": a failure shows the sad Fuxi and a warning icon, only a success shows the tick.
 * @param props Finished probe.
 */
const ProbeResult = ({ probe }: { probe: Probe }) => {
  const c = useTheme();
  const t = useT();
  if (probe.state !== 'ok' && probe.state !== 'failed') return null;
  const ok = probe.state === 'ok';
  const tone = ok ? c.traffic.green : c.traffic.red;
  return (
    <View accessibilityLiveRegion="polite" testID={ok ? 'probe-ok' : 'probe-failed'} style={[styles.result, { backgroundColor: tone.bg }]}>
      <Fuxi mood={ok ? 'hero' : 'sad'} size={56} />
      <View style={styles.providerText}>
        <ProbeHead ok={ok} color={tone.fg} />
        <Text style={[styles.help, { color: tone.fg }]}>{probe.state === 'failed' ? probe.message : t('ai.probeUnderstood')}</Text>
        {probe.state === 'failed' ? <ProbeDetails detail={probe.detail} tech={probe.tech} color={tone.fg} /> : null}
      </View>
    </View>
  );
};

/**
 * Toast after saving.
 * @param count Waiting letters that were explained. @param t Translate function.
 */
const savedToast = (count: number, t: ReturnType<typeof useT>): string => {
  if (count === 0) return t('ai.savedToast');
  return count === 1 ? t('ai.savedToastOne') : t('ai.savedToastMany', { n: count });
};

/**
 * Test and save of the form; keeps the error and the probe state.
 * @param conn Connection as typed. @param typedKey Key as typed. @param stored True when only the stored connection is changed.
 * @param canPreview Whether the preview sheet can open. @param models Models the provider listed (fallbacks of the test).
 * @param onSaved Called after saving. @param onModel Called with the model that passed the test.
 */
const useConnectionActions = (conn: AiConnection, typedKey: string, stored: boolean, canPreview: boolean, models: string[], onSaved: () => void, onModel: (model: string) => void) => {
  const deps = useDeps();
  const t = useT();
  const errorText = useErrorText();
  const run = useApp((s) => s.run);
  const confirmSend = useApp((s) => s.confirmSend);
  const [error, setError] = useState<MessageKey | null>(null);
  const [probe, setProbe] = useState<Probe>({ state: 'idle' });
  const [saving, setSaving] = useState(false);

  /** Returns the key to use, or null (with the problem shown) when the form is incomplete. */
  const checkedKey = async (): Promise<string | null> => {
    // Changing the stored connection without a new key keeps the stored key.
    const k = typedKey.trim() || !stored ? typedKey : (await deps.aiKey.get()) ?? '';
    const problem = validateConnection(conn, k);
    setError(problem);
    return problem === null ? k : null;
  };

  /** Sends the fixed sample letter. */
  const test = async () => {
    const k = await checkedKey();
    if (k === null) return;
    setProbe({ state: 'busy' });
    const r = await testAiConnection(conn, k, deps.fetch, models);
    if (r.ok) onModel(r.model);
    setProbe(r.ok ? { state: 'ok' } : { state: 'failed', message: t(r.key), detail: r.detail, tech: r.tech });
  };

  /** Tests with the sample letter, then stores the connection; the key goes to the Keychain / Keystore. */
  const save = async () => {
    const k = await checkedKey();
    if (k === null) return;
    setSaving(true);
    setProbe({ state: 'idle' });
    // Waiting letters go out only after the preview; where no sheet can open (onboarding) they keep waiting.
    const n = await run(async (d) => {
      try {
        return await saveAiConnection(canPreview ? { ...d, confirmSend } : d, conn, k, models);
      } catch (e) {
        setProbe({ state: 'failed', message: errorText(e), detail: e instanceof ConnectionTestError ? e.detail : null, tech: e instanceof ConnectionTestError ? e.tech : null });
        throw e;
      }
    }, (count) => savedToast(count, t));
    setSaving(false);
    if (n !== undefined) onSaved();
  };

  return { error, probe, saving, test, save };
};

/**
 * Message of a form that could not be saved.
 * @param props Message key or null.
 */
const FormError = ({ error }: { error: MessageKey | null }) => {
  const c = useTheme();
  const t = useT();
  return error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{t(error)}</Text> : null;
};

/**
 * Step 2: key, model and (for own servers) address; test and save.
 * @param props Chosen provider, the stored connection (when changing it), whether the preview sheet can open, and onSaved.
 */
const ConnectionForm = ({ provider, current, canPreview, onSaved }: { provider: AiProvider; current: AiConnection | null; canPreview: boolean; onSaved: () => void }) => {
  const c = useTheme();
  const t = useT();
  const info = AI_PROVIDERS[provider];
  const same = current?.provider === provider ? current : null;
  const [model, setModel] = useState(same?.model ?? info.defaultModel);
  const [baseUrl, setBaseUrl] = useState(same?.baseUrl ?? '');
  const [key, setKey] = useState('');
  const chosen = useRef(same !== null);
  const conn: AiConnection = { provider, model, baseUrl: provider === 'custom' ? baseUrl : info.baseUrl };
  const list = useModelList(conn, key, same !== null, (first) => { if (!chosen.current) setModel(first); });
  const pickModel = (m: string) => { chosen.current = true; setModel(m); };
  const actions = useConnectionActions(conn, key, same !== null, canPreview, list.models, onSaved, setModel);

  return (
    <>
      <FormHead provider={provider} />
      {provider === 'custom' ? <ServerCard value={baseUrl} onChange={setBaseUrl} /> : null}
      <FreeStepsCard provider={provider} />
      <KeyCard provider={provider} value={key} onChange={setKey} stored={same !== null} />
      <ModelCard provider={provider} value={model} onChange={pickModel} list={list} />
      <FormError error={actions.error} />
      <ProbeResult probe={actions.probe} />
      <Text style={[styles.help, { color: c.muted }]}>{t('ai.probeNote')}</Text>
      <FormButtons {...actions} />
    </>
  );
};

/**
 * Badge, name and hint of the chosen provider.
 * @param props Provider.
 */
const FormHead = ({ provider }: { provider: AiProvider }) => {
  const c = useTheme();
  const t = useT();
  const info = AI_PROVIDERS[provider];
  return (
    <View style={styles.formHead}>
      <ProviderBadge provider={provider} size={56} />
      <View style={styles.providerText}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{info.label}</Text>
        <BodyText muted>{t(info.hint)}</BodyText>
      </View>
    </View>
  );
};

/**
 * "Verbindung testen" and "Speichern" with their busy states.
 * @param props Probe state, saving flag, test and save.
 */
const FormButtons = ({ probe, saving, test, save }: Pick<ReturnType<typeof useConnectionActions>, 'probe' | 'saving' | 'test' | 'save'>) => {
  const t = useT();
  const busy = probe.state === 'busy';
  return (
    <View style={styles.actions}>
      <Button label={busy ? t('ai.testing') : t('ai.test')} variant="secondary" icon="check" disabled={busy || saving} grow onPress={() => void test()} />
      <Button label={saving ? t('ai.checking') : t('common.save')} disabled={saving} grow onPress={() => void save()} />
    </View>
  );
};

/**
 * The assistant without frame; used by the stack screen and by the onboarding.
 * @param props onDone after saving, onExit when the user leaves the provider list, canPreview false where no sheet can open.
 */
export const AiConnectAssistant = ({ onDone, onExit, canPreview = true }: { onDone: () => void; onExit: () => void; canPreview?: boolean }) => {
  const t = useT();
  const current = useApp((s) => s.settings.aiConnection);
  const [provider, setProvider] = useState<AiProvider | null>(current?.provider ?? null);
  return (
    <Screen
      testID="screen-aiConnect"
      title={provider ? t('newLetter.connectAi') : t('ai.choose')}
      onBack={() => (provider ? setProvider(null) : onExit())}
    >
      {provider
        ? <ConnectionForm key={provider} provider={provider} current={current} canPreview={canPreview} onSaved={onDone} />
        : <ProviderList onPick={setProvider} />}
    </Screen>
  );
};

type Props = NativeStackScreenProps<RootStackParamList, 'AiConnect'>;

/**
 * Stack screen opened from the profile.
 * @param props navigation.
 */
export const AiConnectScreen = ({ navigation }: Props) => (
  <AiConnectAssistant onDone={() => navigation.goBack()} onExit={() => navigation.goBack()} />
);

const styles = StyleSheet.create({
  intro: { alignItems: 'center', gap: 8, paddingBottom: 4 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'left' },
  badge: { alignItems: 'center', justifyContent: 'center' },
  providerCard: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: 18, padding: 14, minHeight: 72 },
  providerText: { flex: 1, gap: 2 },
  providerName: { fontSize: TYPE.body, fontWeight: '800' },
  providerHint: { fontSize: TYPE.small },
  formHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  step: { fontSize: TYPE.body, fontWeight: '800' },
  help: { fontSize: TYPE.small, lineHeight: 20 },
  keyRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  keyField: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 14 },
  resultHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resultTitle: { fontSize: TYPE.body, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10 },
});
