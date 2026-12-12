/** @file AiConnectionSection.tsx — Profile section "KI-Verbindung": shows the connected AI, change or delete it, or start the assistant. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { AI_PROVIDERS, type AiConnection } from '../../domain/aiConnection';
import { removeAiConnection } from '../../services/aiConnectionService';
import { useRootNavigation } from '../navigation/rootNavigation';
import { Card, SectionTitle, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { ProviderBadge } from './AiConnectScreen';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useStoredText } from '../i18n';

/**
 * Provider, model and status line; a lasting AI failure shows its message.
 * @param props Connection and last error.
 */
const ConnectionStatus = ({ conn, lastError }: { conn: AiConnection; lastError: string | null }) => {
  const c = useTheme();
  const storedText = useStoredText();
  const address = conn.provider === 'custom' ? conn.baseUrl : null;
  return (
    <>
      <View style={styles.row}>
        <ProviderBadge provider={conn.provider} />
        <View style={styles.text}>
          <Text style={[styles.name, { color: c.text }]}>{`${AI_PROVIDERS[conn.provider].label} · ${conn.model}`}</Text>
          <View style={styles.status}>
            <View style={[styles.dot, { backgroundColor: lastError ? c.traffic.red.dot : c.traffic.green.dot }]} />
            <Text style={[styles.meta, { color: c.muted }]}>{lastError ? 'Gestört' : address ?? 'Verbunden'}</Text>
          </View>
        </View>
      </View>
      {lastError ? (
        <View accessibilityLiveRegion="polite" style={[styles.problem, { backgroundColor: c.traffic.red.bg }]}>
          <Text style={[styles.warn, { color: c.traffic.red.fg }]}>{storedText(lastError)}</Text>
          <Text style={[styles.meta, { color: c.traffic.red.fg }]}>Neue Briefe warten, bis die Verbindung wieder klappt. Prüfe sie unter „Ändern“.</Text>
        </View>
      ) : null}
    </>
  );
};

/**
 * "Ändern" and "Verbindung löschen" with a second confirmation.
 */
const ConnectionActions = () => {
  const c = useTheme();
  const run = useApp((s) => s.run);
  const nav = useRootNavigation();
  const [confirm, setConfirm] = useState(false);

  /** Deletes the key and the connection. */
  const remove = async () => {
    await run(removeAiConnection, 'KI-Verbindung gelöscht');
    setConfirm(false);
  };

  if (!confirm) {
    return (
      <View style={styles.actions}>
        <Button label="Ändern" variant="secondary" grow onPress={nav.openAiConnect} />
        <Button label="Verbindung löschen" variant="danger" grow onPress={() => setConfirm(true)} />
      </View>
    );
  }
  return (
    <>
      <Text style={[styles.warn, { color: c.traffic.red.fg }]}>Verbindung wirklich löschen? Neue Briefe warten dann, bis du wieder eine KI verbindest.</Text>
      <Button label="Ja, löschen" variant="danger" icon="trash" onPress={() => void remove()} />
      <Button label="Abbrechen" variant="ghost" onPress={() => setConfirm(false)} />
    </>
  );
};

/**
 * Profile section for the user's own AI.
 */
export const AiConnectionSection = () => {
  const conn = useApp((s) => s.settings.aiConnection);
  const lastError = useApp((s) => s.settings.aiLastError);
  const nav = useRootNavigation();

  return (
    <>
      <SectionTitle>KI-Verbindung</SectionTitle>
      <Card>
        {conn ? (
          <>
            <ConnectionStatus conn={conn} lastError={lastError} />
            <BodyText muted>Der Schlüssel liegt nur im geschützten Speicher dieses Handys.</BodyText>
            <ConnectionActions />
          </>
        ) : (
          <>
            <BodyText muted>Verbinde deine eigene KI, damit Fuxi deine Briefe erklären kann. Bis dahin warten neue Briefe – Scannen und Archiv funktionieren trotzdem.</BodyText>
            <Button label="KI verbinden" icon="sparkle" onPress={nav.openAiConnect} />
          </>
        )}
      </Card>
    </>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, gap: 2 },
  name: { fontSize: TYPE.body, fontWeight: '800' },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  meta: { fontSize: TYPE.small },
  actions: { flexDirection: 'row', gap: 10 },
  warn: { fontSize: TYPE.small, fontWeight: '700' },
  problem: { borderRadius: 12, padding: 12, gap: 4 },
});
