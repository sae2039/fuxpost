/** @file PaperPicker.tsx — Two small switches for the sheet of a letter: A4, A5 or A3, upright or across. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { PaperFormat } from '../../domain/paper';
import type { MessageKey } from '../../i18n/translate';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { TYPE } from '../theme/tokens';

type Choice = { key: MessageKey; next: Partial<PaperFormat>; on: (p: PaperFormat) => boolean };

const CHOICES: readonly (readonly Choice[])[] = [
  [
    { key: 'paper.a4', next: { size: 'a4' }, on: (p) => p.size === 'a4' },
    { key: 'paper.a5', next: { size: 'a5' }, on: (p) => p.size === 'a5' },
    { key: 'paper.a3', next: { size: 'a3' }, on: (p) => p.size === 'a3' },
  ],
  [
    { key: 'paper.portrait', next: { orientation: 'portrait' }, on: (p) => p.orientation === 'portrait' },
    { key: 'paper.landscape', next: { orientation: 'landscape' }, on: (p) => p.orientation === 'landscape' },
  ],
];

/**
 * Size and orientation of the letter paper.
 * @param props Chosen paper and the handler for one changed part (size or orientation).
 */
export const PaperPicker = ({ paper, onChange }: { paper: PaperFormat; onChange: (change: Partial<PaperFormat>) => void }) => {
  const c = useTheme();
  const t = useT();
  return (
    <View testID="paper-picker" style={styles.row}>
      {CHOICES.map((group, i) => (
        <View key={i} style={[styles.group, { borderColor: c.border, backgroundColor: c.card }]}>
          {group.map((choice) => {
            const on = choice.on(paper);
            return (
              <Pressable key={choice.key} accessibilityRole="button" accessibilityLabel={t(choice.key)} accessibilityState={{ selected: on }} onPress={() => onChange(choice.next)} style={[styles.pill, on ? { backgroundColor: c.accent } : null]}>
                <Text style={[styles.label, { color: on ? c.onAccent : c.muted }]}>{t(choice.key)}</Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  group: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, padding: 3, gap: 3 },
  pill: { minHeight: 44, paddingHorizontal: 14, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: TYPE.small, fontWeight: '800' },
});
