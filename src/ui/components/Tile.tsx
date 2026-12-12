/** @file Tile.tsx — Half-width tile with icon and label (templates in the write tab); TileGrid lays them out two per row. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { Icon, type IconName } from '../icons/Icon';

/**
 * One tile.
 * @param props Icon, label, action.
 */
export const Tile = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.tile, { backgroundColor: c.card, borderColor: c.border }]}>
      <Icon name={icon} color={c.accentText} />
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
    </Pressable>
  );
};

/**
 * Two-column grid of tiles.
 * @param props children.
 */
export const TileGrid = ({ children }: { children: React.ReactNode }) => <View style={styles.grid}>{children}</View>;

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48%', borderRadius: 16, borderWidth: 1, padding: 14, gap: 8, minHeight: 80 },
  label: { fontSize: TYPE.body, fontWeight: '700' },
});
