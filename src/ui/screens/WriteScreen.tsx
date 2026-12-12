/** @file WriteScreen.tsx — "Schreiben" tab: new letter, replies to all open letters, the six templates and the neutrality note (spec S7, W5). */
import React, { useMemo } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { sortTodo } from '../../domain/todaySort';
import { START_TEMPLATES, NEW_TEMPLATE_LABEL, NEUTRALITY_NOTE } from '../../domain/templates';
import { Screen, SectionTitle } from '../components/Screen';
import { Button } from '../components/Button';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useNow } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';

/**
 * Write tab.
 */
export const WriteScreen = () => {
  const c = useTheme();
  const today = useNow();
  const letters = useApp((s) => s.letters);
  const senders = useApp((s) => s.senders);
  const nav = useRootNavigation();
  const open = useMemo(() => sortTodo(letters, today).filter((l) => l.status !== 'waiting_for_connection'), [letters, today.getTime()]);

  return (
    <Screen testID="screen-write">
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Schreiben</Text>
      <Button label="Neuer Brief" icon="plus" onPress={() => nav.openNewLetter()} />

      <SectionTitle>Auf einen Brief antworten</SectionTitle>
      {open.length === 0 ? <Text style={[styles.small, { color: c.muted }]}>Keine offenen Briefe.</Text> : null}
      {open.map((l) => (
        <Pressable key={l.id} onPress={() => nav.openReply(l.id)} accessibilityRole="button" style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={styles.rowTexts}>
            <Text style={[styles.rowTitle, { color: c.text }]}>{l.title}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{senders.find((s) => s.id === l.senderId)?.name ?? 'Unbekannter Absender'}</Text>
          </View>
          <Icon name="chevronRight" color={c.muted} />
        </Pressable>
      ))}

      <SectionTitle>Vorlagen</SectionTitle>
      <View style={styles.grid}>
        {START_TEMPLATES.map((t) => (
          <Pressable key={t} onPress={() => nav.openNewLetter(t)} accessibilityRole="button" style={[styles.tile, { backgroundColor: c.card, borderColor: c.border }]}>
            <Icon name="fileText" color={c.accentText} />
            <Text style={[styles.rowTitle, { color: c.text }]}>{NEW_TEMPLATE_LABEL[t]}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.small, { color: c.muted }]}>{NEUTRALITY_NOTE}</Text>
    </Screen>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: TYPE.title, fontWeight: '800' },
  small: { fontSize: TYPE.small },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  rowTexts: { flex: 1, gap: 2 },
  rowTitle: { fontSize: TYPE.body, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', borderRadius: 16, borderWidth: 1, padding: 14, gap: 8, minHeight: 80 },
});
