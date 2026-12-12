/** @file Screen.tsx — Screen frame (safe area, background colour) and shared card/section building blocks. */
import React from 'react';
import { ScrollView, Text, View, StyleSheet, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Full screen with theme background and a scrolling body.
 * @param props Test id, fixed header above and footer below the scroll area, children.
 */
export const Screen = ({ testID, header, footer, children }: { testID: string; header?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }) => {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top }}>
      {header}
      <ScrollView contentContainerStyle={[styles.content, footer ? styles.withFooter : null]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer}
    </View>
  );
};

/**
 * Bar fixed at the bottom of a screen (primary action).
 * @param props children.
 */
export const FooterBar = ({ children }: { children: React.ReactNode }) => {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  return <View style={[styles.footer, { backgroundColor: c.card, borderColor: c.border, paddingBottom: insets.bottom + 10 }]}>{children}</View>;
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
  withFooter: { paddingBottom: 24 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', gap: 10 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  section: { fontSize: TYPE.section, fontWeight: '800', marginTop: 4 },
  body: { fontSize: TYPE.body, lineHeight: 23 },
});
