/** @file AiConnectScreen.tsx — Assistant that connects the user's own AI: choose a provider, get a key, pick a model, test, save. */
import React, { useState } from 'react';
import { Linking, Pressable, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useDeps } from '../../state/AppContext';
import { AI_PROVIDERS, validateConnection, type AiConnection, type AiProvider } from '../../domain/aiConnection';
import { saveAiConnection, testAiConnection } from '../../services/aiConnectionService';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button, IconButton } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/** Providers in the order the assistant lists them. */
const PROVIDER_ORDER: AiProvider[] = ['mistral', 'openai', 'gemini', 'anthropic', 'custom'];

/**
 * Icon of a provider card.
 * @param provider Provider.
 */
export const providerIcon = (provider: AiProvider): IconName => (provider === 'custom' ? 'server' : 'sparkle');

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
 * Step 2: key, model and (for own servers) address; test and save.
 * @param props Chosen provider, the stored connection (when changing it), whether the preview sheet can open, and onSaved.
 */
const ConnectionForm = ({ provider, current, canPreview, onSaved }: { provider: AiProvider; current: AiConnection | null; canPreview: boolean; onSaved: () => void }) => {
  const c = useTheme();
  const deps = useDeps();
  const run = useApp((s) => s.run);
  const confirmSend = useApp((s) => s.confirmSend);
  const info = AI_PROVIDERS[provider];
  const same = current?.provider === provider ? current : null;
  const [model, setModel] = useState(same?.model ?? info.defaultModel);
  const [baseUrl, setBaseUrl] = useState(same?.baseUrl ?? '');
  const [key, setKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [probe, setProbe] = useState<Probe>({ state: 'idle' });
  const [saving, setSaving] = useState(false);

  const conn: AiConnection = { provider, model, baseUrl: provider === 'custom' ? baseUrl : info.baseUrl };

  /** The typed key, or the stored one when the same provider is only being changed. */
  const effectiveKey = async () => (key.trim() || !same ? key : (await deps.aiKey.get()) ?? '');

  /**
   * Checks the form; shows the problem and returns false when something is missing.
   * @param k Key to check.
   */
  const valid = (k: string) => {
    const problem = validateConnection(conn, k);
    setError(problem);
    return problem === null;
  };

  /** Sends the fixed sample letter. */
  const test = async () => {
    const k = await effectiveKey();
    if (!valid(k)) return;
    setProbe({ state: 'busy' });
    const r = await testAiConnection(conn, k, deps.fetch);
    setProbe(r.ok ? { state: 'ok' } : { state: 'failed', message: r.message });
  };

  /** Stores the connection; the key goes to the Keychain / Keystore. */
  const save = async () => {
    const k = await effectiveKey();
    if (!valid(k)) return;
    setSaving(true);
    // Waiting letters go out only after the preview; where no sheet can open (onboarding) they keep waiting.
    const n = await run((d) => saveAiConnection(canPreview ? { ...d, confirmSend } : d, conn, k), (count) => (count > 0
      ? `KI verbunden – Fuxi erklärt jetzt ${count === 1 ? 'einen wartenden Brief' : `${count} wartende Briefe`}`
      : 'KI verbunden'));
    setSaving(false);
    if (n !== undefined) onSaved();
  };

  return (
    <>
      <View style={styles.formHead}>
        <ProviderBadge provider={provider} size={56} />
        <View style={styles.providerText}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{info.label}</Text>
          <BodyText muted>{info.hint}</BodyText>
        </View>
      </View>

      {provider === 'custom' ? (
        <Card>
          <TextField label="Adresse (URL)" value={baseUrl} onChangeText={setBaseUrl} placeholder="http://192.168.0.10:11434/v1" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
          <Text style={[styles.help, { color: c.muted }]}>Die Adresse deines OpenAI-kompatiblen Servers, meist mit /v1 am Ende.</Text>
        </Card>
      ) : null}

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
              value={key}
              onChangeText={setKey}
              placeholder={same ? 'Gespeichert – zum Ändern neu eingeben' : undefined}
              secureTextEntry={!showKey}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <IconButton icon={showKey ? 'eyeOff' : 'eye'} label={showKey ? 'Schlüssel verbergen' : 'Schlüssel anzeigen'} onPress={() => setShowKey(!showKey)} />
        </View>
        <Text style={[styles.help, { color: c.muted }]}>Der Schlüssel bleibt im geschützten Speicher deines Handys. Er landet nie in einer Sicherung.</Text>
      </Card>

      <Card>
        <Text style={[styles.step, { color: c.text }]}>Modell</Text>
        {info.models.length > 0 ? (
          <View style={styles.chips}>
            {info.models.map((m) => <Chip key={m} label={m} selected={model === m} onPress={() => setModel(m)} />)}
          </View>
        ) : null}
        <TextField label="Modellname" value={model} onChangeText={setModel} autoCapitalize="none" autoCorrect={false} placeholder={provider === 'custom' ? 'z. B. llama3.1' : undefined} />
      </Card>

      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}

      {probe.state === 'ok' || probe.state === 'failed' ? (
        <View accessibilityLiveRegion="polite" style={[styles.result, { backgroundColor: probe.state === 'ok' ? c.traffic.green.bg : c.traffic.red.bg }]}>
          <Fuxi mood={probe.state === 'ok' ? 'hero' : 'guard'} size={56} />
          <View style={styles.providerText}>
            <Text style={[styles.resultTitle, { color: probe.state === 'ok' ? c.traffic.green.fg : c.traffic.red.fg }]}>
              {probe.state === 'ok' ? 'Verbindung klappt' : 'Das hat nicht geklappt'}
            </Text>
            <Text style={[styles.help, { color: probe.state === 'ok' ? c.traffic.green.fg : c.traffic.red.fg }]}>
              {probe.state === 'ok' ? 'Fuxi hat den Probebrief verstanden.' : probe.message}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button label={probe.state === 'busy' ? 'Teste …' : 'Verbindung testen'} variant="secondary" icon="check" disabled={probe.state === 'busy' || saving} grow onPress={() => void test()} />
        <Button label={saving ? 'Speichert …' : 'Speichern'} disabled={saving} grow onPress={() => void save()} />
      </View>
    </>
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
      header={<ScreenHeader title={provider ? 'KI verbinden' : 'KI wählen'} onBack={() => (provider ? setProvider(null) : onExit())} />}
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
