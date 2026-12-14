/** @file NotificationsSheet.tsx — Notification centre: daily summary and upcoming deadline messages; a tap opens the letter (spec H7, S9). */
import React, { useMemo } from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { dailySummary, pushText } from '../../domain/reminders';
import { sortTodo } from '../../domain/todaySort';
import { calcDueDate } from '../../domain/dueDate';
import { BottomSheet } from '../components/BottomSheet';
import { Card } from '../components/Screen';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useNow } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

/**
 * Notification centre.
 */
export const NotificationsSheet = () => {
  const c = useTheme();
  const t = useT();
  const today = useNow();
  const letters = useApp((s) => s.letters);
  const hideAmounts = useApp((s) => s.settings.hideAmountsOnLockScreen);
  const close = useApp((s) => s.closeSheet);
  const nav = useRootNavigation();
  const items = useMemo(
    () => sortTodo(letters, today)
      .map((l) => ({ l, due: calcDueDate(l) }))
      .filter((x): x is { l: typeof x.l; due: Date } => x.due !== null)
      .sort((a, b) => a.due.getTime() - b.due.getTime()),
    [letters, today.getTime()],
  );

  return (
    <BottomSheet title={t('home.notifications')} fuxi="horn" onClose={close} testID="sheet-notifications">
      <Card>
        <Text style={[styles.label, { color: c.muted }]}>{t('notifications.summary')}</Text>
        <Text style={[styles.summary, { color: c.text }]}>{dailySummary(letters)}</Text>
      </Card>
      {items.map(({ l, due }) => (
        <Pressable key={l.id} accessibilityRole="button" onPress={() => { close(); nav.openLetter(l.id); }} style={[styles.item, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.body, { color: c.text }]}>{pushText(l, due, today, hideAmounts)}</Text>
        </Pressable>
      ))}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  label: { fontSize: TYPE.small, fontWeight: '700' },
  summary: { fontSize: TYPE.section, fontWeight: '800' },
  item: { borderRadius: 14, borderWidth: 1, padding: 14, minHeight: 48 },
  body: { fontSize: TYPE.body },
});
