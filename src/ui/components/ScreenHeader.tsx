/** @file ScreenHeader.tsx — Top bar of stacked screens: back button, title and an optional element on the right. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { Icon } from '../icons/Icon';

/**
 * Header with "Zurück".
 * @param props Title, back action, right-hand element.
 */
export const ScreenHeader = ({ title, onBack, right }: { title: string; onBack: () => void; right?: React.ReactNode }) => {
  const c = useTheme();
  return (
    <View style={styles.bar}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Zurück" style={[styles.back, { backgroundColor: c.card, borderColor: c.border }]}>
        <Icon name="back" color={c.text} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{title}</Text>
      {right}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800' },
});
