/** @file SentScreen.tsx — Send log after sending: way, recipient, date and time, subject; link back to the letter (spec W10, K9). */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import { SEND_WAY_KEY } from '../../services/sendService';
import { formatGerman, formatTime } from '../../domain/dates';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card } from '../components/Screen';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useRootNavigation } from '../navigation/rootNavigation';
import { Fuxi } from '../icons/Fuxi';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';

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
    [t('sent.way'), t(SEND_WAY_KEY[record.way])],
    [t('f.recipient'), record.to],
    [t('sent.time'), `${formatGerman(at)} · ${formatTime(at)}`],
    [t('sent.subject'), record.subject],
  ];

  return (
    <Screen testID="screen-sent" title={t('send.title')}>
      <View style={styles.center}>
        <Fuxi mood="express" size={132} />
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t(`sent.done${record.way}` as MessageKey)}</Text>
        <Text style={[styles.small, { color: c.muted }]}>{t('sent.protocolIn')}</Text>
      </View>
      <Card>
        {rows.map(([k, v]) => (
          <View key={k} style={styles.row}>
            <Text style={[styles.key, { color: c.muted }]}>{k}</Text>
            <Text style={[styles.value, { color: c.text }]}>{v}</Text>
          </View>
        ))}
      </Card>
      {letter ? <Text style={[styles.small, { color: c.muted }]}>{t('sent.attached', { title: letter.title })}</Text> : null}
      {letter ? <Button label={t('sent.toLetter')} onPress={() => nav.showLetterOnly(letter.id)} /> : null}
      <Button label={t('sent.home')} variant="secondary" onPress={nav.goHome} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  center: { alignItems: 'center', gap: 10, marginTop: 32 },
  title: { fontSize: 24, fontWeight: '800', textAlign: 'center' },
  small: { fontSize: TYPE.small, textAlign: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  key: { fontSize: TYPE.small, fontWeight: '700' },
  value: { flex: 1, fontSize: TYPE.small, fontWeight: '800', textAlign: 'right' },
});
