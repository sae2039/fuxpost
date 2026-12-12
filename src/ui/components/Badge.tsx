/** @file Badge.tsx — Small status label ("Nicht geprüft", "Bitte prüfen", "Erstattung", "In Arbeit"). */
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';

/** Colour family of a badge. */
export type BadgeTone = 'warn' | 'info' | 'ok' | 'neutral';

/**
 * Renders a small rounded label.
 * @param props Text and tone.
 */
export const Badge = ({ text, tone = 'neutral' }: { text: string; tone?: BadgeTone }) => {
  const c = useTheme();
  const colors = {
    warn: c.traffic.yellow,
    ok: c.traffic.green,
    info: { bg: c.tint, fg: c.tintText },
    neutral: { bg: c.border, fg: c.muted },
  }[tone];
  return <Text style={[styles.badge, { backgroundColor: colors.bg, color: colors.fg }]}>{text}</Text>;
};

const styles = StyleSheet.create({
  badge: { fontSize: 12.5, fontWeight: '700', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, overflow: 'hidden', alignSelf: 'flex-start' },
});
