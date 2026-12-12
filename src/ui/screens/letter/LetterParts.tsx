/** @file LetterParts.tsx — Smaller parts of the letter card: sender row, status badges, debit banner, facts card, explanation, timeline, action bar (spec S4, H1–H6). */
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../../state/AppContext';
import type { Letter, TimelineEvent } from '../../../domain/types';
import { calcTrafficLight } from '../../../domain/trafficLight';
import { paymentGuard } from '../../../domain/amount';
import { formatGermanShort, parseIsoDate } from '../../../domain/dates';
import { confirmFacts, cycleTrafficLight, reopen, DONE_REASON_LABEL } from '../../../services/letterActions';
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

/**
 * Sender row (opens the sender sheet), title and traffic-light/status badges.
 * @param props Letter and today.
 */
export const LetterHead = ({ letter, today }: { letter: Letter; today: Date }) => {
  const c = useTheme();
  const sender = useSender(letter.senderId);
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <>
      <Pressable onPress={() => openSheet({ kind: 'sender', senderId: letter.senderId })} accessibilityRole="button" accessibilityLabel={`Absender ${sender?.name ?? 'unbekannt'}`} style={styles.senderRow}>
        <View style={[styles.avatar, { backgroundColor: c.hero }]}><Text style={[styles.avatarText, { color: c.onHero }]}>{sender?.shortName ?? '?'}</Text></View>
        <Text style={[styles.sender, { color: c.muted }]}>{sender?.name ?? 'Unbekannter Absender'}</Text>
        <Icon name="chevronRight" size={18} color={c.muted} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{letter.title}</Text>
      <View style={styles.badges}>
        <TrafficLightChip light={calcTrafficLight(letter, today)} onPress={() => void run((d) => cycleTrafficLight(d, letter.id))} />
        {letter.status === 'waiting_for_connection' ? <Badge text="Wartet auf Verbindung" tone="warn" /> : null}
        {letter.status === 'in_progress' ? <Badge text="In Arbeit" tone="info" /> : null}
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
  if (paymentGuard(letter) !== 'debit_banner') return null;
  return (
    <View style={[styles.banner, { backgroundColor: c.traffic.yellow.bg }]}>
      <Icon name="alert" color={c.traffic.yellow.fg} />
      <Text style={[styles.bannerText, { color: c.traffic.yellow.fg }]}>Automatische Abbuchung (Lastschrift) – bitte nicht selbst überweisen, sonst zahlst du doppelt.</Text>
    </View>
  );
};

/**
 * Card with deadline, amount and the "Stimmt"/"Ändern" buttons.
 * @param props Letter and today.
 */
export const FactsCard = ({ letter, today }: { letter: Letter; today: Date }) => {
  const c = useTheme();
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <Card>
      <DeadlineSection letter={letter} today={today} />
      <View style={[styles.divider, { backgroundColor: c.border }]} />
      <AmountSection letter={letter} />
      <View style={styles.chips}>
        {!letter.verified ? <Button label="Stimmt" icon="check" variant="secondary" onPress={() => void run((d) => confirmFacts(d, letter.id), 'Danke – als geprüft markiert')} /> : null}
        <Button label="Ändern" variant="ghost" icon="write" onPress={() => openSheet({ kind: 'editFacts', letterId: letter.id })} />
      </View>
    </Card>
  );
};

/**
 * Explanation in simple words or the original text, plus the original view.
 * @param props Letter.
 */
export const ExplanationCard = ({ letter }: { letter: Letter }) => {
  const openSheet = useApp((s) => s.openSheet);
  const [showOriginal, setShowOriginal] = useState(false);
  return (
    <Card>
      <View style={styles.chips}>
        <Chip label="Einfach" selected={!showOriginal} onPress={() => setShowOriginal(false)} />
        <Chip label="Original" selected={showOriginal} onPress={() => setShowOriginal(true)} />
      </View>
      <BodyText>{showOriginal ? letter.originalText : letter.explanation || 'Noch keine Erklärung.'}</BodyText>
      <Button label="Original-Brief" variant="secondary" icon="fileText" onPress={() => openSheet({ kind: 'original', letterId: letter.id })} />
    </Card>
  );
};

/**
 * Timeline of the letter ("dd.mm. · text").
 * @param props Events.
 */
export const TimelineCard = ({ events }: { events: TimelineEvent[] }) => {
  const c = useTheme();
  if (events.length === 0) return null;
  return (
    <Card>
      <Text style={[styles.label, { color: c.muted }]}>Verlauf</Text>
      {events.map((e) => (
        <Text key={e.id} style={[styles.small, { color: c.text }]}>{`${formatGermanShort(parseIsoDate(e.date))} · ${e.text}`}</Text>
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
  const insets = useSafeAreaInsets();
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  const nav = useRootNavigation();
  return (
    <View testID="letter-action-bar" style={[styles.actionBar, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 10 }]}>
      {letter.status === 'done' ? (
        <>
          <Text style={[styles.doneText, { color: c.traffic.green.fg }]}>{`Erledigt: ${letter.doneReason ? DONE_REASON_LABEL[letter.doneReason] : ''}`}</Text>
          <Button label="Wieder öffnen" variant="secondary" onPress={() => void run((d) => reopen(d, letter.id), 'Wieder geöffnet')} />
        </>
      ) : (
        <>
          <Button grow label="Erinnern" variant="secondary" icon="bell" onPress={() => openSheet({ kind: 'remind', letterId: letter.id })} />
          <Button grow label="Antworten" variant="secondary" icon="write" onPress={() => nav.openReply(letter.id)} />
          <Button grow label="Erledigt" icon="check" onPress={() => openSheet({ kind: 'done', letterId: letter.id })} />
        </>
      )}
    </View>
  );
};
