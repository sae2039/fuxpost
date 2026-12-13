/** @file ProgressBar.tsx — Thin progress bar for the setup pages; read out as a progress bar by screen readers. */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';

/**
 * Bar filled to value of max.
 * @param props value = reached step, max = number of steps.
 */
export const ProgressBar = ({ value, max }: { value: number; max: number }) => {
  const c = useTheme();
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max, now: value }} style={[styles.track, { backgroundColor: c.border }]}>
      <View style={[styles.fill, { backgroundColor: c.accent, width: `${share * 100}%` }]} />
    </View>
  );
};

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
