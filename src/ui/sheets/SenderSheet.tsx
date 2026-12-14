/** @file SenderSheet.tsx — Sender sheet: address, reference, learned default folder and all letters of this sender (spec A2, S8). */
import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { BottomSheet } from '../components/BottomSheet';
import { Card } from '../components/Screen';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { STATUS_LABEL, useSender } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';

/**
 * Sender sheet.
 * @param props Sender id.
 */
export const SenderSheet = ({ senderId }: { senderId: string }) => {
  const c = useTheme();
  const sender = useSender(senderId);
  const letters = useApp((s) => s.letters);
  const close = useApp((s) => s.closeSheet);
  const nav = useRootNavigation();
  if (!sender) return null;
  const own = letters.filter((l) => l.senderId === senderId).sort((a, b) => b.receivedOn.localeCompare(a.receivedOn));

  return (
    <BottomSheet title={sender.name} fuxi="hero" onClose={close} testID="sheet-sender">
      <Card>
        <Text style={[styles.label, { color: c.muted }]}>Anschrift</Text>
        <Text selectable style={[styles.body, { color: c.text }]}>{sender.address || 'Keine Anschrift erkannt'}</Text>
        <Text style={[styles.body, { color: c.text }]}>{`Zeichen: ${sender.reference ?? '–'}`}</Text>
        <Text style={[styles.body, { color: c.text }]}>{`Standardordner: ${sender.defaultFolder ?? 'noch keiner'}`}</Text>
      </Card>
      <Text style={[styles.label, { color: c.muted }]}>{`Briefe von diesem Absender (${own.length})`}</Text>
      {own.map((l) => (
        <Pressable key={l.id} accessibilityRole="button" onPress={() => { close(); nav.openLetter(l.id); }} style={[styles.item, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.body, { color: c.text }]}>{`${l.title} · ${STATUS_LABEL[l.status]}`}</Text>
        </Pressable>
      ))}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  label: { fontSize: TYPE.small, fontWeight: '700' },
  body: { fontSize: TYPE.body, lineHeight: 22 },
  item: { borderRadius: 14, borderWidth: 1, padding: 14, minHeight: 48 },
});
