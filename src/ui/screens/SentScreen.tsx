/** @file SentScreen.tsx — Send log after sending: way, recipient, date and time, subject; link back to the letter (spec W10, K9). */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import { SEND_WAY_LABEL, SEND_WAY_PAST } from '../../services/sendService';
import { formatGerman, formatTime } from '../../domain/dates';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card } from '../components/Screen';
import { Button } from '../components/Button';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Sent'>;

/**
 * Sent screen.
 * @param props Id of the send record.
 */
export const SentScreen = ({ route }: Props) => {
  const c = useTheme();
  const t = useT();
  const nav = useRootNavigation();
  const record = useApp((s) => s.sent.find((d) => d.id === route.params.sentId));
  const letter = useApp((s) => (record?.letterId ? s.letters.find((l) => l.id === record.letterId) : undefined));
  if (!record) return <Screen testID="screen-sent" title={t('send.title')}><Button label={t('sent.home')} onPress={nav.goHome} /></Screen>;
  const at = new Date(record.sentAt);
  const rows: [string, string][] = [
    ['Versandweg', SEND_WAY_LABEL[record.way]],
    ['Empfänger', record.to],
    ['Zeitpunkt', `${formatGerman(at)} · ${formatTime(at)}`],
    ['Betreff', record.subject],
  ];
  const past = SEND_WAY_PAST[record.way];

  return (
    <Screen testID="screen-sent" title={t('send.title')}>
      <View style={styles.center}>
        <View style={[styles.circle, { backgroundColor: c.traffic.green.bg }]}><Icon name="check" size={44} color={c.traffic.green.fg} strokeWidth={2.8} /></View>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{`${past.charAt(0).toUpperCase()}${past.slice(1)} & protokolliert`}</Text>
        <Text style={[styles.small, { color: c.muted }]}>Das Versandprotokoll liegt im Archiv unter „Gesendet“.</Text>
      </View>
      <Card>
        {rows.map(([k, v]) => (
          <View key={k} style={styles.row}>
            <Text style={[styles.key, { color: c.muted }]}>{k}</Text>
            <Text style={[styles.value, { color: c.text }]}>{v}</Text>
          </View>
        ))}
      </Card>
      {letter ? <Text style={[styles.small, { color: c.muted }]}>{`Hängt jetzt am Vorgang „${letter.title}“ · Status: In Arbeit`}</Text> : null}
      {letter ? <Button label={t('sent.toLetter')} onPress={() => nav.showLetterOnly(letter.id)} /> : null}
      <Button label={t('sent.home')} variant="secondary" onPress={nav.goHome} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 10, marginTop: 32 },
  circle: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  small: { fontSize: TYPE.small, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  key: { fontSize: TYPE.small, fontWeight: '700' },
  value: { flex: 1, fontSize: TYPE.small, fontWeight: '800', textAlign: 'right' },
});
