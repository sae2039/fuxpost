/** @file LetterScreen.tsx — Letter card: sender, traffic light, todo, deadline and amount with check state, payment guard, explanation, original, timeline, action bar (spec H1–H6, A2, A3, S4). */
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import type { Letter, TimelineEvent } from '../../domain/types';
import { calcTrafficLight } from '../../domain/trafficLight';
import { calcDueDate, dueHints, receivedShortcut } from '../../domain/dueDate';
import { daysBetween, formatGerman, formatGermanShort, formatWeekdayDate, parseGermanDate, parseIsoDate, relativeDueText } from '../../domain/dates';
import { TextField } from '../components/TextField';
import { formatEuro, paymentGuard } from '../../domain/amount';
import { confirmFacts, cycleTrafficLight, deleteLetter, reopen, setReceivedOn, DONE_REASON_LABEL } from '../../services/letterActions';
import type { RootStackParamList } from '../navigation/types';
import { Card, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Badge } from '../components/Badge';
import { TrafficLightChip } from '../components/TrafficLightChip';
import { Icon, folderIcon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useLetter, useNow, useSender } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';

/** Confidence below which a value is marked "Bitte prüfen" (spec H2). */
export const CHECK_THRESHOLD = 0.8;

const NO_EVENTS: TimelineEvent[] = [];

/** German words for the meaning of an amount. */
const AMOUNT_KIND_LABEL: Record<Letter['amountKind'], string> = {
  to_pay: 'Zu zahlen',
  refund: 'Erstattung',
  installment_info: 'Rate (nur Info)',
  threatened: 'Angedroht',
  none: 'Kein Betrag',
};

type Props = NativeStackScreenProps<RootStackParamList, 'Letter'>;

/**
 * Check state of one extracted value.
 * @param verified User confirmed. @param confidence Analysis confidence.
 */
const checkBadge = (verified: boolean, confidence: number) => {
  if (verified) return null;
  return confidence < CHECK_THRESHOLD ? <Badge text="Bitte prüfen" tone="warn" /> : <Badge text="Nicht geprüft" tone="neutral" />;
};

/**
 * The letter card.
 * @param props Route params (letter id, follow-up sheet after a scan) and navigation.
 */
export const LetterScreen = ({ route, navigation }: Props) => {
  const { letterId, askFolder, learnedFolder, advertising } = route.params;
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const today = useNow();
  const letter = useLetter(letterId);
  const sender = useSender(letter?.senderId);
  const events = useApp((s) => s.events[letterId] ?? NO_EVENTS);
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  const showToast = useApp((s) => s.showToast);
  const [showOriginal, setShowOriginal] = useState(false);
  const [otherDate, setOtherDate] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const nav = useRootNavigation();

  useEffect(() => {
    if (advertising) openSheet({ kind: 'advertising', letterId });
    else if (askFolder) openSheet({ kind: 'folder', letterId });
    if (learnedFolder) showToast(`Automatisch in „${learnedFolder}“ abgelegt`);
    if (advertising || askFolder || learnedFolder) navigation.setParams({ advertising: false, askFolder: false, learnedFolder: null });
  }, []);

  if (!letter) return <View testID="screen-letter" style={{ flex: 1, backgroundColor: c.bg }} />;

  const light = calcTrafficLight(letter, today);
  const due = calcDueDate(letter);
  const isRelative = !letter.dueDate && letter.dueRelativeDays !== null;
  const hints = due ? dueHints(due, letter.letterType, isRelative) : null;
  const guard = paymentGuard(letter);
  const done = letter.status === 'done';

  /** Applies a typed receipt date (TT.MM.JJJJ); future dates are refused by the service. */
  const applyOtherDate = async () => {
    const iso = parseGermanDate(otherDate ?? '');
    if (!iso) { setDateError('Bitte ein gültiges Datum eingeben (TT.MM.JJJJ).'); return; }
    setDateError(null);
    setOtherDate(null);
    await run((d) => setReceivedOn(d, letter.id, iso));
  };

  /** Removes the sample letter and returns to the start screen. */
  const removeSample = async () => {
    await run((d) => deleteLetter(d, letter.id), 'Musterbrief entfernt');
    navigation.goBack();
  };

  return (
    <View testID="screen-letter" style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Zurück" style={styles.back}>
          <Icon name="back" color={c.text} />
        </Pressable>
        <View style={[styles.folder, { backgroundColor: c.tint }]}>
          <Icon name={folderIcon(letter.folder)} size={16} color={c.tintText} />
          <Text style={[styles.small, { color: c.tintText }]}>{letter.folder}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {letter.isSample ? (
          <Card style={{ backgroundColor: c.tint }}>
            <BodyText>Das ist ein Musterbrief zum Ausprobieren.</BodyText>
            <Button label="Musterbrief entfernen" variant="ghost" icon="trash" onPress={() => void removeSample()} />
          </Card>
        ) : null}

        <Pressable onPress={() => openSheet({ kind: 'sender', senderId: letter.senderId })} accessibilityRole="button" accessibilityLabel={`Absender ${sender?.name ?? 'unbekannt'}`} style={styles.senderRow}>
          <View style={[styles.avatar, { backgroundColor: c.hero }]}><Text style={[styles.avatarText, { color: c.onHero }]}>{sender?.shortName ?? '?'}</Text></View>
          <Text style={[styles.sender, { color: c.muted }]}>{sender?.name ?? 'Unbekannter Absender'}</Text>
          <Icon name="chevronRight" size={18} color={c.muted} />
        </Pressable>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{letter.title}</Text>
        <View style={styles.badges}>
          <TrafficLightChip light={light} onPress={() => void run((d) => cycleTrafficLight(d, letter.id))} />
          {letter.status === 'waiting_for_connection' ? <Badge text="Wartet auf Verbindung" tone="warn" /> : null}
          {letter.status === 'in_progress' ? <Badge text="In Arbeit" tone="info" /> : null}
        </View>

        <Card>
          <Text style={[styles.label, { color: c.muted }]}>Was muss ich tun?</Text>
          <Text style={[styles.todo, { color: c.text }]}>{letter.todo}</Text>
        </Card>

        {guard === 'debit_banner' ? (
          <View style={[styles.banner, { backgroundColor: c.traffic.yellow.bg }]}>
            <Icon name="alert" color={c.traffic.yellow.fg} />
            <Text style={[styles.bannerText, { color: c.traffic.yellow.fg }]}>Automatische Abbuchung (Lastschrift) – bitte nicht selbst überweisen, sonst zahlst du doppelt.</Text>
          </View>
        ) : null}

        <Card>
          <View style={styles.factRow}>
            <Icon name="calendar" color={c.accentText} />
            <View style={styles.factTexts}>
              <Text style={[styles.label, { color: c.muted }]}>Frist</Text>
              {due ? (
                <>
                  <Text style={[styles.factValue, { color: c.text }]}>{formatWeekdayDate(due)}</Text>
                  <Text style={[styles.small, { color: c.muted }]}>{relativeDueText(daysBetween(today, due))}</Text>
                </>
              ) : <Text style={[styles.factValue, { color: c.text }]}>Keine Frist</Text>}
              {letter.dueSource ? <Text style={[styles.quote, { color: c.muted }]}>{`Im Brief: „${letter.dueSource}“`}</Text> : null}
            </View>
            {due ? checkBadge(letter.verified, letter.confidenceDue) : null}
          </View>

          {isRelative ? (
            <View style={styles.received}>
              <Text style={[styles.body, { color: c.text }]}>Wann hast du den Brief bekommen?</Text>
              <Text style={[styles.small, { color: c.muted }]}>{`Eingang: ${formatGerman(parseIsoDate(letter.receivedOn))}`}</Text>
              <View style={styles.chips}>
                {(['today', 'yesterday', 'day_before'] as const).map((k) => (
                  <Chip
                    key={k}
                    label={{ today: 'Heute', yesterday: 'Gestern', day_before: 'Vorgestern' }[k]}
                    selected={letter.receivedOn === receivedShortcut(k, today)}
                    onPress={() => void run((d) => setReceivedOn(d, letter.id, receivedShortcut(k, d.clock.now())))}
                  />
                ))}
                <Chip label="Anderes Datum" selected={otherDate !== null} onPress={() => { setOtherDate(otherDate === null ? '' : null); setDateError(null); }} />
              </View>
              {otherDate !== null ? (
                <View style={styles.received}>
                  <TextField label="Eingangsdatum" value={otherDate} onChangeText={setOtherDate} placeholder="TT.MM.JJJJ" keyboardType="numbers-and-punctuation" />
                  {dateError ? <Text style={[styles.small, { color: c.traffic.red.fg }]}>{dateError}</Text> : null}
                  <Button label="Datum übernehmen" variant="secondary" onPress={() => void applyOtherDate()} />
                </View>
              ) : null}
            </View>
          ) : null}
          {hints?.weekendOrHoliday ? <Text style={[styles.hint, { color: c.muted }]}>Hinweis: Fällt auf ein Wochenende/Feiertag – Fuxpost verschiebt die Frist nicht. Erledige es im Zweifel vorher.</Text> : null}
          {hints?.deliveryFiction ? <Text style={[styles.hint, { color: c.muted }]}>Bei Bescheiden von Behörden gilt oft die 4-Tages-Zugangsfiktion: Der Brief gilt am 4. Tag nach dem Datum im Brief als zugestellt. Prüfe die Frist im Original.</Text> : null}

          <View style={[styles.divider, { backgroundColor: c.border }]} />

          <View style={styles.factRow}>
            <Icon name="creditCard" color={c.accentText} />
            <View style={styles.factTexts}>
              <Text style={[styles.label, { color: c.muted }]}>Betrag</Text>
              <Text style={[styles.factValue, { color: c.text }]}>{letter.amountValue !== null ? formatEuro(letter.amountValue) : 'Kein Betrag'}</Text>
              {letter.amountKind !== 'none' && letter.amountKind !== 'to_pay' ? <Badge text={AMOUNT_KIND_LABEL[letter.amountKind]} tone={letter.amountKind === 'refund' ? 'ok' : 'info'} /> : null}
              {letter.amountSource ? <Text style={[styles.quote, { color: c.muted }]}>{`Im Brief: „${letter.amountSource}“`}</Text> : null}
            </View>
            {letter.amountValue !== null ? checkBadge(letter.verified, letter.confidenceAmount) : null}
          </View>

          {guard === 'pay' ? (
            <View style={[styles.pay, { backgroundColor: c.bg }]}>
              <Text style={[styles.small, { color: c.muted }]}>Überweisung</Text>
              {letter.iban ? <Text selectable style={[styles.body, { color: c.text }]}>{`IBAN: ${letter.iban}`}</Text> : null}
              {letter.paymentReference ? <Text selectable style={[styles.body, { color: c.text }]}>{`Verwendungszweck: ${letter.paymentReference}`}</Text> : null}
            </View>
          ) : null}

          <View style={styles.chips}>
            {!letter.verified ? <Button label="Stimmt" icon="check" variant="secondary" onPress={() => void run((d) => confirmFacts(d, letter.id), 'Danke – als geprüft markiert')} /> : null}
            <Button label="Ändern" variant="ghost" icon="write" onPress={() => openSheet({ kind: 'editFacts', letterId: letter.id })} />
          </View>
        </Card>

        <Card>
          <View style={styles.chips}>
            <Chip label="Einfach" selected={!showOriginal} onPress={() => setShowOriginal(false)} />
            <Chip label="Original" selected={showOriginal} onPress={() => setShowOriginal(true)} />
          </View>
          <BodyText>{showOriginal ? letter.originalText : letter.explanation || 'Noch keine Erklärung.'}</BodyText>
          <Button label="Original-Brief" variant="secondary" icon="fileText" onPress={() => openSheet({ kind: 'original', letterId: letter.id })} />
        </Card>

        {events.length > 0 ? (
          <Card>
            <Text style={[styles.label, { color: c.muted }]}>Verlauf</Text>
            {events.map((e) => (
              <Text key={e.id} style={[styles.small, { color: c.text }]}>{`${formatGermanShort(parseIsoDate(e.date))} · ${e.text}`}</Text>
            ))}
          </Card>
        ) : null}

        <Text style={[styles.hint, { color: c.muted }]}>Fuxpost erklärt Briefe, ist aber keine Rechtsberatung.</Text>
      </ScrollView>

      <View testID="letter-action-bar" style={[styles.actionBar, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 10 }]}>
        {done ? (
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
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  folder: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 12.5, fontWeight: '800' },
  sender: { flex: 1, fontSize: TYPE.body, fontWeight: '600' },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  todo: { fontSize: 20, fontWeight: '700', lineHeight: 27 },
  banner: { flexDirection: 'row', gap: 10, borderRadius: 14, padding: 14, alignItems: 'flex-start' },
  bannerText: { flex: 1, fontSize: TYPE.body, fontWeight: '600', lineHeight: 22 },
  factRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  factTexts: { flex: 1, gap: 3 },
  factValue: { fontSize: TYPE.section, fontWeight: '800' },
  quote: { fontSize: TYPE.small, fontStyle: 'italic' },
  received: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: TYPE.small, lineHeight: 20 },
  divider: { height: 1 },
  pay: { borderRadius: 12, padding: 12, gap: 4 },
  body: { fontSize: TYPE.body },
  small: { fontSize: TYPE.small },
  actionBar: { flexDirection: 'row', gap: 10, alignItems: 'center', borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10 },
  doneText: { flex: 1, fontSize: TYPE.body, fontWeight: '800' },
});
