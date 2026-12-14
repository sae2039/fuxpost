/** @file SegmentTabs.tsx — Row of pill tabs that splits a long page into categories. */
import React from 'react';
import { Pressable, ScrollView, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Tab pills; the selected one is orange.
 * @param props Tabs (id and label), selected id, change handler.
 */
export const SegmentTabs = <Id extends string>({ tabs, value, onChange }: { tabs: readonly { id: Id; label: string }[]; value: Id; onChange: (id: Id) => void }) => {
  const c = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={[styles.bar, { backgroundColor: c.card, borderColor: c.border }]} contentContainerStyle={styles.content}>
      {tabs.map((tab) => {
        const on = tab.id === value;
        return (
          <Pressable key={tab.id} onPress={() => onChange(tab.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label} style={[styles.pill, on ? { backgroundColor: c.accent } : null]}>
            <Text style={[styles.label, { color: on ? c.onAccent : c.muted }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  bar: { flexGrow: 0, borderRadius: 22, borderWidth: 1 },
  content: { padding: 5, gap: 4, flexGrow: 1 },
  pill: { flexGrow: 1, minHeight: 44, paddingHorizontal: 16, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: TYPE.body, fontWeight: '800' },
});
