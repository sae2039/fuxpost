/** @file TrafficLightChip.tsx — Traffic-light chip of the letter card (colour dot plus word, tap cycles the colour) and a plain dot for lists. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { TrafficLight } from '../../domain/types';
import { TRAFFIC_LIGHT_KEY } from '../../domain/trafficLight';
import { useT } from '../i18n';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Chip with dot and word; never colour alone (spec Kap. 3).
 * @param props Current light and tap action.
 */
export const TrafficLightChip = ({ light, onPress }: { light: TrafficLight; onPress: () => void }) => {
  const t = useTheme().traffic[light];
  const tr = useT();
  const word = tr(TRAFFIC_LIGHT_KEY[light]);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={tr('traffic.label', { label: word })} accessibilityHint={tr('traffic.hint')} style={[styles.chip, { backgroundColor: t.bg }]}>
      <View style={[styles.dot, { backgroundColor: t.dot }]} />
      <Text style={[styles.label, { color: t.fg }]}>{word}</Text>
    </Pressable>
  );
};

/**
 * Small coloured dot for list rows (the row text carries the meaning).
 * @param props Light.
 */
export const TrafficDot = ({ light }: { light: TrafficLight }) => <View style={[styles.dot, { backgroundColor: useTheme().traffic[light].dot }]} />;

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 12, minHeight: 32, alignSelf: 'flex-start' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  label: { fontSize: TYPE.small, fontWeight: '700' },
});
