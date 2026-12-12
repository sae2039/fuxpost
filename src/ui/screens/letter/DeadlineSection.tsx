/** @file DeadlineSection.tsx — Deadline part of the letter card: date, relative text, quote, check badge, receipt-date picker and hints (spec H2, A4). */
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../../../state/AppContext';
import type { Letter } from '../../../domain/types';
import { calcDueDate, dueHints, receivedShortcut } from '../../../domain/dueDate';
import { daysBetween, formatGerman, formatWeekdayDate, parseGermanDate, parseIsoDate, relativeDueText } from '../../../domain/dates';
import { setReceivedOn } from '../../../services/letterActions';
import type { MessageKey } from '../../../i18n/translate';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { TextField } from '../../components/TextField';
import { Icon } from '../../icons/Icon';
import { useTheme } from '../../theme/useTheme';
import { useT } from '../../i18n';
import { CheckBadge } from './CheckBadge';
import { letterStyles as styles } from './letterStyles';

const SHORTCUTS: { key: 'today' | 'yesterday' | 'day_before'; label: MessageKey }[] = [
  { key: 'today', label: 'letter.today' },
  { key: 'yesterday', label: 'letter.yesterday' },
  { key: 'day_before', label: 'letter.dayBefore' },
];

/**
 * "Wann hast du den Brief bekommen?": shortcuts plus a typed date.
 * @param props Letter and today.
 */
const ReceivedPicker = ({ letter, today }: { letter: Letter; today: Date }) => {
  const c = useTheme();
  const t = useT();
  const run = useApp((s) => s.run);
  const [otherDate, setOtherDate] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);

  /** Opens or closes the date field. */
  const toggleOther = () => {
    setOtherDate(otherDate === null ? '' : null);
    setDateError(null);
  };

  /** Applies a typed receipt date (TT.MM.JJJJ); future dates are refused by the service. */
  const applyOtherDate = async () => {
    const iso = parseGermanDate(otherDate ?? '');
    if (!iso) { setDateError(t('letter.badDate')); return; }
    setDateError(null);
    setOtherDate(null);
    await run((d) => setReceivedOn(d, letter.id, iso));
  };

  return (
    <View style={styles.received}>
      <Text style={[styles.body, { color: c.text }]}>{t('letter.receivedQuestion')}</Text>
      <Text style={[styles.small, { color: c.muted }]}>{t('letter.received', { date: formatGerman(parseIsoDate(letter.receivedOn)) })}</Text>
      <View style={styles.chips}>
        {SHORTCUTS.map((s) => (
          <Chip
            key={s.key}
            label={t(s.label)}
            selected={letter.receivedOn === receivedShortcut(s.key, today)}
            onPress={() => void run((d) => setReceivedOn(d, letter.id, receivedShortcut(s.key, d.clock.now())))}
          />
        ))}
        <Chip label={t('letter.otherDate')} selected={otherDate !== null} onPress={toggleOther} />
      </View>
      {otherDate !== null ? (
        <View style={styles.received}>
          <TextField label={t('letter.receivedDate')} value={otherDate} onChangeText={setOtherDate} placeholder="TT.MM.JJJJ" keyboardType="numbers-and-punctuation" />
          {dateError ? <Text style={[styles.small, { color: c.traffic.red.fg }]}>{dateError}</Text> : null}
          <Button label={t('letter.applyDate')} variant="secondary" onPress={() => void applyOtherDate()} />
        </View>
      ) : null}
    </View>
  );
};

/**
 * Deadline block of the facts card.
 * @param props Letter and today.
 */
export const DeadlineSection = ({ letter, today }: { letter: Letter; today: Date }) => {
  const c = useTheme();
  const t = useT();
  const due = calcDueDate(letter);
  const isRelative = !letter.dueDate && letter.dueRelativeDays !== null;
  const hints = due ? dueHints(due, letter.letterType, isRelative) : null;

  return (
    <>
      <View style={styles.factRow}>
        <Icon name="calendar" color={c.accentText} />
        <View style={styles.factTexts}>
          <Text style={[styles.label, { color: c.muted }]}>{t('letter.deadline')}</Text>
          {due ? (
            <>
              <Text style={[styles.factValue, { color: c.text }]}>{formatWeekdayDate(due)}</Text>
              <Text style={[styles.small, { color: c.muted }]}>{relativeDueText(daysBetween(today, due))}</Text>
            </>
          ) : <Text style={[styles.factValue, { color: c.text }]}>{t('letter.noDeadline')}</Text>}
          {letter.dueSource ? <Text style={[styles.quote, { color: c.muted }]}>{t('letter.inLetter', { quote: letter.dueSource })}</Text> : null}
        </View>
        {due ? <CheckBadge verified={letter.verified} confidence={letter.confidenceDue} /> : null}
      </View>
      {isRelative ? <ReceivedPicker letter={letter} today={today} /> : null}
      {hints?.weekendOrHoliday ? <Text style={[styles.hint, { color: c.muted }]}>Hinweis: Fällt auf ein Wochenende/Feiertag – Fuxpost verschiebt die Frist nicht. Erledige es im Zweifel vorher.</Text> : null}
      {hints?.deliveryFiction ? <Text style={[styles.hint, { color: c.muted }]}>Bei Bescheiden von Behörden gilt oft die 4-Tages-Zugangsfiktion: Der Brief gilt am 4. Tag nach dem Datum im Brief als zugestellt. Prüfe die Frist im Original.</Text> : null}
    </>
  );
};
