/** @file ChatThread.tsx — The exchange about one matter as chat bubbles: received letters on the left, own replies on the right, oldest first. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { ThreadEntry } from '../../domain/thread';
import { formatGermanShort, parseIsoDate } from '../../domain/dates';
import { Card } from './Screen';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { TYPE } from '../theme/tokens';

/**
 * Chat card; hidden while the thread has only the open letter itself.
 * @param props Entries, the id of the entry that is open now and what a tap does.
 */
export const ChatThread = ({ entries, currentId, onOpen }: { entries: ThreadEntry[]; currentId: string; onOpen: (e: ThreadEntry) => void }) => {
  const c = useTheme();
  const t = useT();
  if (entries.length < 2) return null;
  return (
    <Card testID="thread-card">
      <Text accessibilityRole="header" style={[styles.title, { color: c.muted }]}>{t('thread.title')}</Text>
      {entries.map((e) => {
        const sent = e.kind === 'sent';
        const open = e.id === currentId;
        return (
          <Pressable
            key={`${e.kind}-${e.id}`}
            testID={`bubble-${e.kind}-${e.id}`}
            onPress={() => onOpen(e)}
            disabled={open}
            accessibilityRole="button"
            accessibilityLabel={`${sent ? t('thread.sent') : t('thread.received')}: ${e.title}`}
            style={[styles.bubble, sent ? styles.right : styles.left, { backgroundColor: sent ? c.tint : c.bg, borderColor: open ? c.accent : c.border }]}
          >
            <Text style={[styles.kind, { color: c.muted }]}>{`${sent ? t('thread.sent') : t('thread.received')} · ${formatGermanShort(parseIsoDate(e.date.slice(0, 10)))}`}</Text>
            <Text style={[styles.text, { color: c.text }]}>{e.title}</Text>
          </Pressable>
        );
      })}
    </Card>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: TYPE.small, fontWeight: '800' },
  bubble: { maxWidth: '86%', borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, gap: 2 },
  left: { alignSelf: 'flex-start', borderBottomLeftRadius: 4 },
  right: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  kind: { fontSize: 12 },
  text: { fontSize: TYPE.body, fontWeight: '700' },
});
