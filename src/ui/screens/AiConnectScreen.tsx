/** @file AiConnectScreen.tsx — Assistant that connects the user's own AI: choose a provider, get a key, pick a model, test, save. */
import React, { useState } from 'react';
import { Linking, Pressable, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useDeps } from '../../state/AppContext';
import { AI_PROVIDERS, validateConnection, type AiConnection, type AiProvider } from '../../domain/aiConnection';
import { saveAiConnection, testAiConnection } from '../../services/aiConnectionService';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText } from '../components/Screen';
import { Button, IconButton } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { useErrorText, useT } from '../i18n';
import { TYPE } from '../theme/tokens';

/** Providers in the order the assistant lists them. */
const PROVIDER_ORDER: AiProvider[] = ['mistral', 'openai', 'gemini', 'anthropic', 'custom'];

/**
 * Icon of a provider card.
 * @param provider Provider.
 */
const providerIcon = (provider: AiProvider): IconName => (provider === 'custom' ? 'server' : 'sparkle');

/** Result of "Verbindung testen". */
type Probe = { state: 'idle' } | { state: 'busy' } | { state: 'ok' } | { state: 'failed'; message: string };

/**
 * Round tinted badge with the provider icon.
 * @param props provider and size.
 */
export const ProviderBadge = ({ provider, size = 44 }: { provider: AiProvider; size?: number }) => {
  const c = useTheme();
  return (
    <View style={[styles.badge, { width: size, height: size, borderRadius: size / 3, backgroundColor: c.tint }]}>
      <Icon name={providerIcon(provider)} color={c.tintText} size={size / 2} />
    </View>
  );
};

/**
 * Step 1: one large card per provider.
 * @param props onPick with the chosen provider.
 */
const ProviderList = ({ onPick }: { onPick: (p: AiProvider) => void }) => {
  const c = useTheme();
  return (
    <>
      <View style={styles.intro}>
        <Fuxi mood="hero" size={96} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Welche KI soll Fuxi nutzen?</Text>
        <BodyText muted>Du verbindest dein eigenes Konto. Namen, Anschrift, IBAN und Kennnummern ersetzt Fuxpost vorher auf dem Handy durch Platzhalter.</BodyText>
      </View>
      {PROVIDER_ORDER.map((p) => (
        <Pressable
          key={p}
          onPress={() => onPick(p)}
          accessibilityRole="button"
          accessibilityLabel={`${AI_PROVIDERS[p].label}. ${AI_PROVIDERS[p].hint}`}
          style={({ pressed }) => [styles.providerCard, { backgroundColor: c.card, borderColor: c.border, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
        >
          <ProviderBadge provider={p} />
          <View style={styles.providerText}>
            <Text style={[styles.providerName, { color: c.text }]}>{AI_PROVIDERS[p].label}</Text>
            <Text style={[styles.providerHint, { color: c.muted }]} numberOfLines={2}>{AI_PROVIDERS[p].hint}</Text>
          </View>
          <Icon name="chevronRight" color={c.muted} />
        </Pressable>
      ))}
    </>
  );
};

/**
 * Address of an own server.
 * @param props value and change handler.
 */
const ServerCard = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => {
  const c = useTheme();
  return (
    <Card>
      <TextField label="Adresse (URL)" value={value} onChangeText={onChange} placeholder="http://192.168.0.10:11434/v1" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
      <Text style={[styles.help, { color: c.muted }]}>Die Adresse deines OpenAI-kompatiblen Servers, meist mit /v1 am Ende.</Text>
    </Card>
  );
};

/**
 * Where to get the key, and the hidden key field with a show/hide button.
 * @param props Provider, typed key, change handler, and whether a key is already stored.
 */
const KeyCard = ({ provider, value, onChange, stored }: { provider: AiProvider; value: string; onChange: (v: string) => void; stored: boolean }) => {
  const c = useTheme();
  const info = AI_PROVIDERS[provider];
  const [visible, setVisible] = useState(false);
  return (
    <Card>
      {info.keyUrl ? (
        <>
          <Text style={[styles.step, { color: c.text }]}>So bekommst du deinen Schlüssel</Text>
          <BodyText muted>Melde dich beim Anbieter an, lege einen API-Schlüssel an und kopiere ihn hierher.</BodyText>
          <Button label="Schlüssel holen" variant="secondary" icon="key" onPress={() => void Linking.openURL(info.keyUrl ?? '')} />
        </>
      ) : null}
      <View style={styles.keyRow}>
        <View style={styles.keyField}>
          <TextField
            label={info.keyRequired ? 'API-Schlüssel' : 'API-Schlüssel (optional)'}
            value={value}
            onChangeText={onChange}
            placeholder={stored ? 'Gespeichert – zum Ändern neu eingeben' : undefined}
            secureTextEntry={!visible}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <IconButton icon={visible ? 'eyeOff' : 'eye'} label={visible ? 'Schlüssel verbergen' : 'Schlüssel anzeigen'} onPress={() => setVisible(!visible)} />
      </View>
      <Text style={[styles.help, { color: c.muted }]}>Der Schlüssel bleibt im geschützten Speicher deines Handys. Er landet nie in einer Sicherung.</Text>
    </Card>
  );
};

/**
 * Model chips with the free model field.
 * @param props Provider, model and change handler.
 */
const ModelCard = ({ provider, value, onChange }: { provider: AiProvider; value: string; onChange: (v: string) => void }) => {
  const c = useTheme();
  const { models } = AI_PROVIDERS[provider];
  return (
    <Card>
      <Text style={[styles.step, { color: c.text }]}>Modell</Text>
      {models.length > 0 ? (
        <View style={styles.chips}>
          {models.map((m) => <Chip key={m} label={m} selected={value === m} onPress={() => onChange(m)} />)}
        </View>
      ) : null}
      <TextField label="Modellname" value={value} onChangeText={onChange} autoCapitalize="none" autoCorrect={false} placeholder={provider === 'custom' ? 'z. B. llama3.1' : undefined} />
    </Card>
  );
};

/**
 * Result card of "Verbindung testen" with Fuxi.
 * @param props Finished probe.
 */
const ProbeResult = ({ probe }: { probe: Probe }) => {
  const c = useTheme();
  if (probe.state !== 'ok' && probe.state !== 'failed') return null;
  const ok = probe.state === 'ok';
  const tone = ok ? c.traffic.green : c.traffic.red;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.result, { backgroundColor: tone.bg }]}>
      <Fuxi mood={ok ? 'hero' : 'guard'} size={56} />
      <View style={styles.providerText}>
        <Text style={[styles.resultTitle, { color: tone.fg }]}>{ok ? 'Verbindung klappt' : 'Das hat nicht geklappt'}</Text>
        <Text style={[styles.help, { color: tone.fg }]}>{probe.state === 'failed' ? probe.message : 'Fuxi hat den Probebrief verstanden.'}</Text>
      </View>
    </View>
  );
};

/**
 * Toast after saving.
 * @param count Waiting letters that were explained.
 */
const savedToast = (count: number): string => {
  if (count === 0) return 'KI verbunden';
  return `KI verbunden – Fuxi erklärt jetzt ${count === 1 ? 'einen wartenden Brief' : `${count} wartende Briefe`}`;
};

/**
 * Test and save of the form; keeps the error and the probe state.
 * @param conn Connection as typed. @param typedKey Key as typed. @param stored True when only the stored connection is changed.
 * @param canPreview Whether the preview sheet can open. @param onSaved Called after saving.
 */
const useConnectionActions = (conn: AiConnection, typedKey: string, stored: boolean, canPreview: boolean, onSaved: () => void) => {
  const deps = useDeps();
  const t = useT();
  const errorText = useErrorText();
  const run = useApp((s) => s.run);
  const confirmSend = useApp((s) => s.confirmSend);
  const [error, setError] = useState<string | null>(null);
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
    const r = await testAiConnection(conn, k, deps.fetch);
    setProbe(r.ok ? { state: 'ok' } : { state: 'failed', message: t(r.key) });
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
        return await saveAiConnection(canPreview ? { ...d, confirmSend } : d, conn, k);
      } catch (e) {
        setProbe({ state: 'failed', message: errorText(e) });
        throw e;
      }
    }, savedToast);
    setSaving(false);
    if (n !== undefined) onSaved();
  };

  return { error, probe, saving, test, save };
};

/**
 * Step 2: key, model and (for own servers) address; test and save.
 * @param props Chosen provider, the stored connection (when changing it), whether the preview sheet can open, and onSaved.
 */
const ConnectionForm = ({ provider, current, canPreview, onSaved }: { provider: AiProvider; current: AiConnection | null; canPreview: boolean; onSaved: () => void }) => {
  const c = useTheme();
  const info = AI_PROVIDERS[provider];
  const same = current?.provider === provider ? current : null;
  const [model, setModel] = useState(same?.model ?? info.defaultModel);
  const [baseUrl, setBaseUrl] = useState(same?.baseUrl ?? '');
  const [key, setKey] = useState('');
  const conn: AiConnection = { provider, model, baseUrl: provider === 'custom' ? baseUrl : info.baseUrl };
  const actions = useConnectionActions(conn, key, same !== null, canPreview, onSaved);

  return (
    <>
      <FormHead provider={provider} />
      {provider === 'custom' ? <ServerCard value={baseUrl} onChange={setBaseUrl} /> : null}
      <KeyCard provider={provider} value={key} onChange={setKey} stored={same !== null} />
      <ModelCard provider={provider} value={model} onChange={setModel} />
      {actions.error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{actions.error}</Text> : null}
      <ProbeResult probe={actions.probe} />
      <Text style={[styles.help, { color: c.muted }]}>Vor dem Speichern schickt Fuxpost einen erfundenen Probebrief an die KI und prüft, ob sie ihn richtig liest.</Text>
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
  const info = AI_PROVIDERS[provider];
  return (
    <View style={styles.formHead}>
      <ProviderBadge provider={provider} size={56} />
      <View style={styles.providerText}>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{info.label}</Text>
        <BodyText muted>{info.hint}</BodyText>
      </View>
    </View>
  );
};

/**
 * "Verbindung testen" and "Speichern" with their busy states.
 * @param props Probe state, saving flag, test and save.
 */
const FormButtons = ({ probe, saving, test, save }: Pick<ReturnType<typeof useConnectionActions>, 'probe' | 'saving' | 'test' | 'save'>) => {
  const busy = probe.state === 'busy';
  return (
    <View style={styles.actions}>
      <Button label={busy ? 'Teste …' : 'Verbindung testen'} variant="secondary" icon="check" disabled={busy || saving} grow onPress={() => void test()} />
      <Button label={saving ? 'Prüft …' : 'Speichern'} disabled={saving} grow onPress={() => void save()} />
    </View>
  );
};

/**
 * The assistant without frame; used by the stack screen and by the onboarding.
 * @param props onDone after saving, onExit when the user leaves the provider list, canPreview false where no sheet can open.
 */
export const AiConnectAssistant = ({ onDone, onExit, canPreview = true }: { onDone: () => void; onExit: () => void; canPreview?: boolean }) => {
  const current = useApp((s) => s.settings.aiConnection);
  const [provider, setProvider] = useState<AiProvider | null>(current?.provider ?? null);
  return (
    <Screen
      testID="screen-aiConnect"
      title={provider ? 'KI verbinden' : 'KI wählen'}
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
  resultTitle: { fontSize: TYPE.body, fontWeight: '800' },
  actions: { flexDirection: 'row', gap: 10 },
});
