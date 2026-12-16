/** @file RemindSheet.tsx — Reminders: three switches (7 days, 2 days, due day at 08:00) with dates, or quick chips for letters without deadline (spec H4, K3). */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import type { ReminderDefaults } from '../../domain/types';
import { calcDueDate } from '../../domain/dueDate';
import { addDays, formatGermanShort, weekdayShort } from '../../domain/dates';
import type { QuickReminderKind } from '../../domain/reminders';
import { setReminders, setQuickReminder } from '../../services/reminderService';
import type { MessageKey } from '../../i18n/translate';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { SwitchRow } from '../components/Switch';
import { BodyText } from '../components/Screen';
import { useLetter, useNow } from '../hooks';
import { useLanguage, useT } from '../i18n';

const REMINDER_HOUR = 8;
const SLOTS: { key: keyof ReminderDefaults; label: MessageKey; offset: number }[] = [
  { key: 'd7', label: 'profile.d7', offset: -7 },
  { key: 'd2', label: 'profile.d2', offset: -2 },
  { key: 'd0', label: 'profile.d0', offset: 0 },
];
const QUICK: { kind: QuickReminderKind; label: MessageKey }[] = [
  { kind: 'tomorrow', label: 'remind.tomorrow' },
  { kind: 'in3days', label: 'remind.in3days' },
  { kind: 'in1week', label: 'remind.in1week' },
];

/**
 * Reminder sheet.
 * @param props Letter id.
 */
export const RemindSheet = ({ letterId }: { letterId: string }) => {
  const t = useT();
  const lang = useLanguage();
  const now = useNow();
  const letter = useLetter(letterId);
  const defaults = useApp((s) => s.settings.defaultReminders);
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const [opts, setOpts] = useState<ReminderDefaults>(defaults);
  if (!letter) return null;
  const due = calcDueDate(letter);

  /** Schedules the switched-on reminders. */
  const save = async () => {
    close();
    await run((d) => setReminders(d, letterId, opts), (slots) => (slots.length === 0 ? t('toast.noMoreReminders') : slots.length === 1 ? t('toast.remindersSetOne') : t('toast.remindersSetMany', { n: slots.length })));
  };

  /**
   * Schedules one quick reminder.
   * @param kind Chosen chip.
   */
  const quick = async (kind: QuickReminderKind) => {
    close();
    await run((d) => setQuickReminder(d, letterId, kind), t('toast.reminderSet'));
  };

  if (!due) {
    return (
      <BottomSheet title={t('letter.remind')} fuxi="deadline" onClose={close} testID="sheet-remind">
        <BodyText muted>{t('remind.noDue')}</BodyText>
        <View style={styles.chips}>
          {QUICK.map((q) => <Chip key={q.kind} label={t(q.label)} onPress={() => void quick(q.kind)} />)}
        </View>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title={t('letter.remind')} fuxi="deadline" onClose={close} testID="sheet-remind">
      {SLOTS.map((s) => {
        const at = addDays(due, s.offset);
        at.setHours(REMINDER_HOUR, 0, 0, 0);
        const past = at.getTime() <= now.getTime();
        return (
          <SwitchRow
            key={s.key}
            label={t(s.label)}
            detail={past ? `${weekdayShort(at, lang)}, ${formatGermanShort(at)} · ${t('remind.past')}` : `${weekdayShort(at, lang)}, ${formatGermanShort(at)} · 08:00`}
            value={opts[s.key] && !past}
            disabled={past}
            onChange={(v) => setOpts({ ...opts, [s.key]: v })}
          />
        );
      })}
      <BodyText muted>{t('remind.hint')}</BodyText>
      <Button label={t('common.save')} onPress={() => void save()} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
