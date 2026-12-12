/** @file TabBar.tsx — Fixed bottom bar with four tabs and the central scan button (FAB) that opens the import sheet (spec Kap. 4, S7). */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../theme/useTheme';
import { Icon, type IconName } from '../icons/Icon';
import type { TabParamList } from './types';

const TABS: { name: keyof TabParamList; label: string; icon: IconName }[] = [
  { name: 'Home', label: 'Start', icon: 'home' },
  { name: 'Archive', label: 'Archiv', icon: 'archive' },
  { name: 'Write', label: 'Schreiben', icon: 'write' },
  { name: 'Profile', label: 'Profil', icon: 'user' },
];

/**
 * Renders the tab bar; the scan button sits between Archiv and Schreiben.
 * @param props Tab state and navigation from React Navigation.
 */
export const TabBar = ({ state, navigation }: BottomTabBarProps) => {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const openSheet = useApp((s) => s.openSheet);
  const active = state.routes[state.index]?.name;

  /** One tab button. */
  const tab = (t: (typeof TABS)[number]) => {
    const selected = active === t.name;
    const color = selected ? c.accentText : c.muted;
    return (
      <Pressable key={t.name} onPress={() => navigation.navigate(t.name)} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected }} style={styles.tab}>
        <Icon name={t.icon} color={color} />
        <Text style={[styles.label, { color }]}>{t.label}</Text>
      </Pressable>
    );
  };

  return (
    <View testID="tab-bar" style={[styles.bar, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 6 }]}>
      {tab(TABS[0])}
      {tab(TABS[1])}
      <Pressable onPress={() => openSheet({ kind: 'import' })} accessibilityRole="button" accessibilityLabel="Scannen" style={styles.fabWrap}>
        <View style={[styles.fab, { backgroundColor: c.accent }]}>
          <Icon name="scan" size={28} color={c.onAccent} strokeWidth={2.4} />
        </View>
      </Pressable>
      {tab(TABS[2])}
      {tab(TABS[3])}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48, justifyContent: 'center' },
  label: { fontSize: 12.5, fontWeight: '600' },
  fabWrap: { flex: 1, alignItems: 'center' },
  fab: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center', marginTop: -26, elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 8, shadowOffset: { width: 0, height: 4 } },
});
