/** @file HomeScreen.tsx — Start screen: hero card with open count and next deadline, "Heute zu tun" sorted red → yellow → green, empty state (spec H3, S3). */
import React, { useMemo } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { sortTodo, heroSummary } from '../../domain/todaySort';
import { calcTrafficLight } from '../../domain/trafficLight';
import { calcDueDate } from '../../domain/dueDate';
import { daysBetween, formatGermanShort, relativeDueText, weekdayShort } from '../../domain/dates';
import type { Letter } from '../../domain/types';
import { Screen, SectionTitle, BodyText } from '../components/Screen';
import { Button, IconButton } from '../components/Button';
import { TrafficDot } from '../components/TrafficLightChip';
import { Fuxi } from '../icons/Fuxi';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE, MIN_TOUCH } from '../theme/tokens';
import { useNow } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';

/**
 * Second line of a todo row: sender and deadline or state.
 * @param l Letter. @param senderName Name of the sender. @param today Current date.
 */
const rowDetail = (l: Letter, senderName: string, today: Date): string => {
  if (l.status === 'waiting_for_connection') return `${senderName} · Fuxi wartet auf Internet`;
  const due = calcDueDate(l);
  return due ? `${senderName} · ${relativeDueText(daysBetween(today, due))}` : `${senderName} · ohne Frist`;
};

/**
 * Start screen.
 */
export const HomeScreen = () => {
  const c = useTheme();
  const today = useNow();
  const letters = useApp((s) => s.letters);
  const senders = useApp((s) => s.senders);
  const profileName = useApp((s) => s.settings.profile.name);
  const isDark = useApp((s) => s.settings.theme === 'dark');
  const updateSettings = useApp((s) => s.updateSettings);
  const openSheet = useApp((s) => s.openSheet);
  const nav = useRootNavigation();
  const todo = useMemo(() => sortTodo(letters, today), [letters, today.getTime()]);
  const hero = useMemo(() => heroSummary(letters, today), [letters, today.getTime()]);
  const senderName = (id: string) => senders.find((s) => s.id === id)?.name ?? 'Unbekannter Absender';

  return (
    <Screen testID="screen-home">
      <View style={styles.header}>
        <View style={styles.greeting}>
          <Text style={[styles.small, { color: c.muted }]}>{`${weekdayShort(today)}, ${formatGermanShort(today)}`}</Text>
          <Text accessibilityRole="header" style={[styles.hello, { color: c.text }]}>{profileName ? `Hallo ${profileName.split(' ')[0]}` : 'Hallo'}</Text>
        </View>
        <IconButton icon={isDark ? 'sun' : 'moon'} label={isDark ? 'Helles Design' : 'Dunkles Design'} onPress={() => void updateSettings({ theme: isDark ? 'light' : 'dark' })} />
        <IconButton icon="bell" label="Mitteilungen" badge={hero.openCount} onPress={() => openSheet({ kind: 'notifications' })} />
      </View>

      {hero.openCount > 0 ? (
        <View style={[styles.hero, { backgroundColor: c.hero }]}>
          <View style={styles.heroTexts}>
            <Text style={[styles.heroCount, { color: c.onHero }]}>{`${hero.openCount} ${hero.openCount === 1 ? 'Brief' : 'Briefe'} offen`}</Text>
            <Text style={[styles.small, { color: c.onHero }]}>
              {hero.nextDue ? `Nächste Frist: ${weekdayShort(hero.nextDue)}, ${formatGermanShort(hero.nextDue)}` : 'Keine Frist offen'}
            </Text>
            {hero.mostUrgentId ? <Button label="Jetzt erledigen" onPress={() => nav.openLetter(hero.mostUrgentId as string)} /> : null}
          </View>
          <Fuxi mood="hero" size={96} />
        </View>
      ) : null}

      <SectionTitle>Heute zu tun</SectionTitle>
      {todo.length === 0 ? (
        <View style={styles.empty}>
          <Fuxi mood="guard" size={88} />
          <BodyText>Alles erledigt. Fuxi hält Wache.</BodyText>
        </View>
      ) : (
        todo.map((l) => (
          <View key={l.id} style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
            <Pressable style={styles.rowMain} onPress={() => nav.openLetter(l.id)} accessibilityRole="button">
              <TrafficDot light={calcTrafficLight(l, today)} />
              <View style={styles.rowTexts}>
                <Text testID="todo-title" style={[styles.rowTitle, { color: c.text }]}>{l.title}</Text>
                <Text style={[styles.small, { color: c.muted }]}>{rowDetail(l, senderName(l.senderId), today)}</Text>
              </View>
            </Pressable>
            <Pressable onPress={() => openSheet({ kind: 'done', letterId: l.id })} accessibilityRole="button" accessibilityLabel={`Erledigt: ${l.title}`} style={[styles.check, { borderColor: c.border }]}>
              <Icon name="check" color={c.muted} />
            </Pressable>
          </View>
        ))
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { flex: 1 },
  hello: { fontSize: TYPE.title, fontWeight: '800' },
  small: { fontSize: TYPE.small },
  hero: { borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroTexts: { flex: 1, gap: 8 },
  heroCount: { fontSize: 24, fontWeight: '800' },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: 1, paddingLeft: 14 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  rowTexts: { flex: 1, gap: 2 },
  rowTitle: { fontSize: TYPE.body, fontWeight: '700' },
  check: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', margin: 8 },
});
