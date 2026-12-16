/** @file HomeScreen.tsx — Start screen: hero card with open count and next deadline, "Heute zu tun" sorted red → yellow → green, empty state (spec H3, S3). */
import React, { useMemo } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { sortTodo, heroSummary } from '../../domain/todaySort';
import { calcTrafficLight } from '../../domain/trafficLight';
import { calcDueDate } from '../../domain/dueDate';
import { daysBetween, formatGermanShort, relativeDueText, weekdayShort } from '../../domain/dates';
import type { Letter } from '../../domain/types';
import { Screen, SectionTitle, BodyText, SmallText } from '../components/Screen';
import { useLanguage, useT } from '../i18n';
import { translate } from '../../i18n/translate';
import type { Language } from '../../i18n/languages';
import { Button, IconButton } from '../components/Button';
import { TrafficDot } from '../components/TrafficLightChip';
import { Fuxi } from '../icons/Fuxi';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE, MIN_TOUCH } from '../theme/tokens';
import { useLetterData } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';

type Hero = ReturnType<typeof heroSummary>;

/**
 * Second line of a todo row: sender and deadline or state.
 * @param l Letter. @param senderName Name of the sender. @param today Current date. @param lang Active language.
 */
const rowDetail = (l: Letter, senderName: string, today: Date, lang: Language): string => {
  if (l.status === 'waiting_for_connection') return `${senderName} · ${translate(lang, 'home.waitingInternet')}`;
  const due = calcDueDate(l);
  return `${senderName} · ${due ? relativeDueText(daysBetween(today, due), lang) : translate(lang, 'due.none')}`;
};

/**
 * Design switch and the bell of the notification centre, right of the greeting.
 * @param props Number of open letters for the bell badge.
 */
const HomeActions = ({ openCount }: { openCount: number }) => {
  const t = useT();
  const isDark = useApp((s) => s.settings.theme === 'dark');
  const updateSettings = useApp((s) => s.updateSettings);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <View style={styles.header}>
      <IconButton icon={isDark ? 'sun' : 'moon'} label={isDark ? t('home.lightDesign') : t('home.darkDesign')} onPress={() => void updateSettings({ theme: isDark ? 'light' : 'dark' })} />
      <IconButton icon="bell" label={t('home.notifications')} badge={openCount} onPress={() => openSheet({ kind: 'notifications' })} />
    </View>
  );
};

/**
 * Hero card "N Briefe offen" with the next deadline and "Jetzt erledigen".
 * @param props Hero summary.
 */
const HeroCard = ({ hero }: { hero: Hero }) => {
  const c = useTheme();
  const t = useT();
  const lang = useLanguage();
  const nav = useRootNavigation();
  if (hero.openCount === 0) return null;
  const urgentId = hero.mostUrgentId;
  return (
    <View style={[styles.hero, { backgroundColor: c.hero }]}>
      <View style={styles.heroTexts}>
        <Text style={[styles.heroCount, { color: c.onHero }]}>{hero.openCount === 1 ? t('home.openOne') : t('home.openMany', { n: hero.openCount })}</Text>
        <Text style={[styles.small, { color: c.onHero }]}>
          {hero.nextDue ? t('home.nextDue', { date: `${weekdayShort(hero.nextDue, lang)}, ${formatGermanShort(hero.nextDue)}` }) : t('home.noDue')}
        </Text>
        {urgentId ? <Button label={t('home.doNow')} onPress={() => nav.openLetter(urgentId)} /> : null}
      </View>
      <Fuxi mood="hero" size={96} />
    </View>
  );
};

/**
 * One row of "Heute zu tun" with the quick done button.
 * @param props Letter, sender name and today.
 */
const TodoRow = ({ letter, senderName, today }: { letter: Letter; senderName: string; today: Date }) => {
  const c = useTheme();
  const t = useT();
  const lang = useLanguage();
  const openSheet = useApp((s) => s.openSheet);
  const nav = useRootNavigation();
  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
      <Pressable style={styles.rowMain} onPress={() => nav.openLetter(letter.id)} accessibilityRole="button">
        <TrafficDot light={calcTrafficLight(letter, today)} />
        <View style={styles.rowTexts}>
          <Text testID="todo-title" style={[styles.rowTitle, { color: c.text }]}>{letter.title}</Text>
          <Text style={[styles.small, { color: c.muted }]}>{rowDetail(letter, senderName, today, lang)}</Text>
        </View>
      </Pressable>
      <Pressable onPress={() => openSheet({ kind: 'done', letterId: letter.id })} accessibilityRole="button" accessibilityLabel={t('home.done', { title: letter.title })} style={[styles.check, { borderColor: c.border }]}>
        <Icon name="check" color={c.muted} />
      </Pressable>
    </View>
  );
};

/**
 * Start screen.
 */
export const HomeScreen = () => {
  const t = useT();
  const lang = useLanguage();
  const { today, letters, senders } = useLetterData();
  const profileName = useApp((s) => s.settings.profile.name);
  const todo = useMemo(() => sortTodo(letters, today), [letters, today.getTime()]);
  const hero = useMemo(() => heroSummary(letters, today), [letters, today.getTime()]);
  const senderName = (id: string) => senders.find((s) => s.id === id)?.name ?? t('common.unknownSender');
  const hello = profileName ? t('home.helloName', { name: profileName.split(' ')[0] }) : t('home.hello');

  return (
    <Screen testID="screen-home" title={hello} right={<HomeActions openCount={hero.openCount} />}>
      <SmallText>{`${weekdayShort(today, lang)}, ${formatGermanShort(today)}`}</SmallText>
      <HeroCard hero={hero} />
      <SectionTitle>{t('home.todo')}</SectionTitle>
      {todo.length === 0 ? (
        <View style={styles.empty}>
          <Fuxi mood="done" size={88} />
          <BodyText>{t('home.empty')}</BodyText>
        </View>
      ) : (
        todo.map((l) => <TodoRow key={l.id} letter={l} senderName={senderName(l.senderId)} today={today} />)
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
