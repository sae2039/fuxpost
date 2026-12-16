/** @file LetterParts.tsx — Smaller parts of the letter card: sender row, status badges, debit banner, facts card, explanation, timeline, action bar (spec S4, H1–H6). */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../../state/AppContext';
import type { Letter, TimelineEvent } from '../../../domain/types';
import { calcTrafficLight } from '../../../domain/trafficLight';
import { paymentGuard } from '../../../domain/amount';
import { formatGermanShort, parseIsoDate } from '../../../domain/dates';
import { confirmFacts, cycleTrafficLight, reopen, DONE_REASON_KEY } from '../../../services/letterActions';
import { Card, BodyText } from '../../components/Screen';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { Badge } from '../../components/Badge';
import { TrafficLightChip } from '../../components/TrafficLightChip';
import { Icon } from '../../icons/Icon';
import { useTheme } from '../../theme/useTheme';
import { useSender } from '../../hooks';
import { useRootNavigation } from '../../navigation/rootNavigation';
import { DeadlineSection } from './DeadlineSection';
import { AmountSection } from './AmountSection';
import { letterStyles as styles } from './letterStyles';
import { explainInLanguage } from '../../../services/explainService';
import { isLanguage, LANGUAGE_NATIVE_NAME } from '../../../i18n/languages';
import { contentEdge, useDirection, useExplanationLanguage, useStoredText, useT } from '../../i18n';

/**
 * Sender row (opens the sender sheet), title and traffic-light/status badges.
 * @param props Letter and today.
 */
export const LetterHead = ({ letter, today }: { letter: Letter; today: Date }) => {
  const c = useTheme();
  const t = useT();
  const sender = useSender(letter.senderId);
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <>
      <Pressable onPress={() => openSheet({ kind: 'sender', senderId: letter.senderId })} accessibilityRole="button" accessibilityLabel={t('letter.senderAria', { name: sender?.name ?? t('common.unknownLower') })} style={styles.senderRow}>
        <View style={[styles.avatar, { backgroundColor: c.hero }]}><Text style={[styles.avatarText, { color: c.onHero }]}>{sender?.shortName ?? '?'}</Text></View>
        <Text style={[styles.sender, { color: c.muted }]}>{sender?.name ?? t('common.unknownSender')}</Text>
        <Icon name="chevronRight" size={18} color={c.muted} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{letter.title}</Text>
      <View style={styles.badges}>
        <TrafficLightChip light={calcTrafficLight(letter, today)} onPress={() => void run((d) => cycleTrafficLight(d, letter.id))} />
        {letter.status === 'waiting_for_connection' ? <Badge text={t('status.waiting')} tone="warn" /> : null}
        {letter.status === 'in_progress' ? <Badge text={t('status.inProgress')} tone="info" /> : null}
      </View>
    </>
  );
};

/**
 * Double-payment guard: shown for direct debit instead of a payment call (spec A5).
 * @param props Letter.
 */
export const DebitBanner = ({ letter }: { letter: Letter }) => {
  const c = useTheme();
  const t = useT();
  if (paymentGuard(letter) !== 'debit_banner') return null;
  return (
    <View style={[styles.banner, { backgroundColor: c.traffic.yellow.bg }]}>
      <Icon name="alert" color={c.traffic.yellow.fg} />
      <Text style={[styles.bannerText, { color: c.traffic.yellow.fg }]}>{t('letter.debit')}</Text>
    </View>
  );
};

/**
 * Card with deadline, amount and the "Stimmt"/"Ändern" buttons.
 * @param props Letter and today.
 */
export const FactsCard = ({ letter, today }: { letter: Letter; today: Date }) => {
  const c = useTheme();
  return (
    <Card>
      <DeadlineSection letter={letter} today={today} />
      <View style={[styles.divider, { backgroundColor: c.border }]} />
      <AmountSection letter={letter} />
      <FactsActions letter={letter} />
    </Card>
  );
};

/**
 * "Stimmt" (only while unchecked) and "Ändern".
 * @param props Letter.
 */
const FactsActions = ({ letter }: { letter: Letter }) => {
  const t = useT();
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <View style={styles.chips}>
      {!letter.verified ? <Button label={t('letter.confirm')} icon="check" variant="secondary" onPress={() => void run((d) => confirmFacts(d, letter.id), t('toast.markedChecked'))} /> : null}
      <Button label={t('letter.change')} variant="ghost" icon="write" onPress={() => openSheet({ kind: 'editFacts', letterId: letter.id })} />
    </View>
  );
};

/** Which text the explanation card shows. */
type ExplainMode = 'letter' | 'native' | 'original';

/**
 * Whether the letter has its own language and an explanation in the active language.
 * @param letter Letter. @param active Active app language.
 */
const explainLanguages = (letter: Letter, active: string) => {
  const sameLanguage = letter.letterLanguage === active;
  const hasNative = !sameLanguage && Boolean(letter.explanationNative) && letter.nativeLanguage === active;
  const letterLangName = isLanguage(letter.letterLanguage) ? LANGUAGE_NATIVE_NAME[letter.letterLanguage] : letter.letterLanguage.toUpperCase();
  return { sameLanguage, hasNative, letterLangName };
};

/**
 * The mode actually shown: "native" falls back to "letter" while no native explanation exists.
 * @param mode Chosen mode. @param hasNative Native explanation available.
 */
const shownMode = (mode: ExplainMode, hasNative: boolean): ExplainMode => (mode === 'native' && !hasNative ? 'letter' : mode);

/**
 * Text of the shown mode.
 * @param letter Letter. @param shown Shown mode. @param none Text when no explanation exists.
 */
const explanationText = (letter: Letter, shown: ExplainMode, none: string): string => {
  if (shown === 'original') return letter.originalText;
  if (shown === 'native') return letter.explanationNative ?? '';
  return letter.explanation || none;
};

/**
 * "Explain again in my language": asks the AI and then switches to the native explanation.
 * @param letterId Letter. @param active Active language. @param onDone Called after success.
 */
const useExplainAgain = (letterId: string, active: Parameters<typeof explainInLanguage>[2], onDone: () => void) => {
  const run = useApp((s) => s.run);
  const [busy, setBusy] = useState(false);

  /** Asks the AI for the short explanation in the active language. */
  const explainAgain = async () => {
    setBusy(true);
    const ok = await run(async (d) => { await explainInLanguage(d, letterId, active); return true; });
    setBusy(false);
    if (ok) onDone();
  };
  return { busy, explainAgain };
};

/**
 * The three chips that choose which explanation is shown.
 * @param props Chosen mode, setter and the labels (no native label hides that chip).
 */
const ExplainChips = ({ shown, setMode, letterLabel, nativeLabel }: { shown: ExplainMode; setMode: (m: ExplainMode) => void; letterLabel: string; nativeLabel: string | null }) => {
  const t = useT();
  return (
    <View style={styles.chips}>
      <Chip testID="explain-letter" label={letterLabel} selected={shown === 'letter'} onPress={() => setMode('letter')} />
      {nativeLabel ? <Chip testID="explain-native" label={nativeLabel} selected={shown === 'native'} onPress={() => setMode('native')} /> : null}
      <Chip testID="explain-original" label={t('explain.original')} selected={shown === 'original'} onPress={() => setMode('original')} />
    </View>
  );
};

/**
 * "Explain again in my language" button.
 * @param props Busy flag, the own language name and the press handler.
 */
const ExplainAgainButton = ({ busy, langName, onPress }: { busy: boolean; langName: string; onPress: () => void }) => {
  const t = useT();
  return <Button testID="explain-again" label={busy ? t('explain.busy') : t('explain.again', { lang: langName })} variant="secondary" icon="sparkle" disabled={busy} onPress={onPress} />;
};

/**
 * Explanation in the letter language, in the own language or the original text, plus the original view.
 * @param props Letter.
 */
export const ExplanationCard = ({ letter }: { letter: Letter }) => {
  const c = useTheme();
  const t = useT();
  const active = useExplanationLanguage();
  const openSheet = useApp((s) => s.openSheet);
  const { sameLanguage, hasNative, letterLangName } = explainLanguages(letter, active);
  const [mode, setMode] = useState<ExplainMode>(hasNative ? 'native' : 'letter');
  const { busy, explainAgain } = useExplainAgain(letter.id, active, () => setMode('native'));
  const shown = shownMode(mode, hasNative);
  const appDirection = useDirection();
  const shownText = explanationText(letter, shown, t('explain.none'));
  const nativeName = LANGUAGE_NATIVE_NAME[active];

  return (
    <Card>
      <ExplainChips shown={shown} setMode={setMode} letterLabel={sameLanguage ? t('explain.simple') : t('explain.inLanguage', { lang: letterLangName })} nativeLabel={hasNative ? t('explain.inLanguage', { lang: nativeName }) : null} />
      <Text testID="explanation-text" style={[styles.body, styles.explanation, { color: c.text }, contentEdge(shownText, appDirection)]}>{shownText}</Text>
      {shown === 'native' && letter.todoNative ? <BodyText>{t('explain.todo', { todo: letter.todoNative })}</BodyText> : null}
      {!sameLanguage && !hasNative ? <ExplainAgainButton busy={busy} langName={nativeName} onPress={() => void explainAgain()} /> : null}
      <Button label={t('letter.originalLetter')} variant="secondary" icon="fileText" onPress={() => openSheet({ kind: 'original', letterId: letter.id })} />
    </Card>
  );
};

/**
 * Timeline of the letter ("dd.mm. · text").
 * @param props Events.
 */
export const TimelineCard = ({ events }: { events: TimelineEvent[] }) => {
  const c = useTheme();
  const t = useT();
  const storedText = useStoredText();
  if (events.length === 0) return null;
  return (
    <Card>
      <Text style={[styles.label, { color: c.muted }]}>{t('letter.timeline')}</Text>
      {events.map((e) => (
        <Text key={e.id} style={[styles.small, { color: c.text }]}>{`${formatGermanShort(parseIsoDate(e.date))} · ${storedText(e.text)}`}</Text>
      ))}
    </Card>
  );
};

/**
 * Fixed action bar: Erinnern · Antworten · Erledigt, or the done reason with "Wieder öffnen".
 * @param props Letter.
 */
export const ActionBar = ({ letter }: { letter: Letter }) => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  const nav = useRootNavigation();
  return (
    <View testID="letter-action-bar" style={[styles.actionBar, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 10 }]}>
      {letter.status === 'done' ? (
        <>
          <Text style={[styles.doneText, { color: c.traffic.green.fg }]}>{t('done.label', { reason: letter.doneReason ? t(DONE_REASON_KEY[letter.doneReason]) : '' })}</Text>
          <Button label={t('letter.reopen')} variant="secondary" onPress={() => void run((d) => reopen(d, letter.id), t('toast.reopened'))} />
        </>
      ) : (
        <>
          <Button grow label={t('letter.remind')} variant="secondary" icon="bell" onPress={() => openSheet({ kind: 'remind', letterId: letter.id })} />
          <Button grow label={t('letter.reply')} variant="secondary" icon="write" onPress={() => nav.openReply(letter.id)} />
          <Button grow label={t('letter.done')} icon="check" onPress={() => openSheet({ kind: 'done', letterId: letter.id })} />
        </>
      )}
    </View>
  );
};
