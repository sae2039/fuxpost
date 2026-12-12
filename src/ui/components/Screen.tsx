/** @file Screen.tsx — Screen frame (safe area, background colour) and shared card/section building blocks. */
import React from 'react';
import { ScrollView, Text, View, StyleSheet, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Full screen with theme background; scrolls unless `fixed` is set.
 * @param props Test id, footer below the scroll area, children.
 */
export const Screen = ({ testID, footer, children }: { testID: string; footer?: React.ReactNode; children: React.ReactNode }) => {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer}
    </View>
  );
};

/**
 * White rounded card.
 * @param props Extra style and children.
 */
export const Card = ({ style, children }: { style?: ViewStyle; children: React.ReactNode }) => {
  const c = useTheme();
  return <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
};

/**
 * Section heading.
 * @param props Text.
 */
export const SectionTitle = ({ children }: { children: string }) => (
  <Text accessibilityRole="header" style={[styles.section, { color: useTheme().text }]}>{children}</Text>
);

/**
 * Body text in theme colour.
 * @param props muted for secondary text, children.
 */
export const BodyText = ({ muted = false, children }: { muted?: boolean; children: React.ReactNode }) => {
  const c = useTheme();
  return <Text style={[styles.body, { color: muted ? c.muted : c.text }]}>{children}</Text>;
};

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 140 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  section: { fontSize: TYPE.section, fontWeight: '800', marginTop: 4 },
  body: { fontSize: TYPE.body, lineHeight: 23 },
});
