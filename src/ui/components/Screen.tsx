/** @file Screen.tsx — The page template of the whole app: safe area, background, shared header, scrolling body, footer; plus card and text building blocks. */
import React from 'react';
import { ScrollView, Text, View, StyleSheet, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import type { FuxiMood } from '../icons/fuxiArt';
import { ScreenHeader } from './ScreenHeader';
import { HeroBanner } from './HeroBanner';
import { useDirection } from '../i18n';
import { KeyboardContext, useKeyboardLayout } from '../keyboard';

type ScreenProps = {
  testID: string;
  /** Page title; shown in the shared header. */
  title?: string;
  /** Back action of stacked pages. */
  onBack?: () => void;
  /** Element on the right of the header. */
  right?: React.ReactNode;
  /** Fuxi pose that belongs to this area; shown small in the header. */
  fuxi?: FuxiMood;
  footer?: React.ReactNode;
  /** false for pages that manage their own scrolling (camera). */
  scroll?: boolean;
  children: React.ReactNode;
};

/**
 * The scrolling (or fixed) body of a page.
 * @param props Whether it scrolls, the keyboard layout, the hero banner, whether a footer follows, children.
 */
const ScreenBody = ({ scroll, keyboard, hero, withFooter, children }: { scroll: boolean; keyboard: ReturnType<typeof useKeyboardLayout>; hero: React.ReactNode; withFooter: boolean; children: React.ReactNode }) => {
  if (!scroll) return <View style={styles.fixed}>{children}</View>;
  return (
    <ScrollView ref={keyboard.scrollRef} testID="screen-body" onLayout={keyboard.onScrollLayout} contentContainerStyle={[styles.content, withFooter ? styles.withFooter : null]} keyboardShouldPersistTaps="handled">{hero}{children}</ScrollView>
  );
};

/**
 * Full page with theme background, shared header and a scrolling body.
 * @param props Test id, header parts, footer, children.
 */
export const Screen = ({ testID, title, onBack, right, fuxi, footer, scroll = true, children }: ScreenProps) => {
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const direction = useDirection();
  const keyboard = useKeyboardLayout();
  const hero = scroll && !onBack && title !== undefined && fuxi ? <HeroBanner title={title} fuxi={fuxi} /> : null;
  return (
    <KeyboardContext.Provider value={keyboard.context}>
      <View ref={keyboard.rootRef} testID={testID} style={{ flex: 1, backgroundColor: c.bg, paddingTop: hero ? 0 : insets.top, paddingBottom: keyboard.overlap, direction }}>
        {title !== undefined && !hero ? <ScreenHeader title={title} onBack={onBack} right={right} fuxi={fuxi} /> : null}
        <ScreenBody scroll={scroll} keyboard={keyboard} hero={hero} withFooter={Boolean(footer)}>{children}</ScreenBody>
        {footer}
      </View>
    </KeyboardContext.Provider>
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
export const Card = ({ style, children, testID }: { style?: ViewStyle; children: React.ReactNode; testID?: string }) => {
  const c = useTheme();
  return <View testID={testID} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }, style]}>{children}</View>;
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

/**
 * Small secondary text (hints, notes).
 * @param props Colour override and children.
 */
export const SmallText = ({ color, children }: { color?: string; children: React.ReactNode }) => {
  const c = useTheme();
  return <Text style={[styles.small, { color: color ?? c.muted }]}>{children}</Text>;
};

/**
 * Error or warning line in the traffic-light red, read out by screen readers.
 * @param props children.
 */
export const ErrorText = ({ children }: { children: React.ReactNode }) => {
  const c = useTheme();
  return <Text accessibilityLiveRegion="polite" style={[styles.error, { color: c.traffic.red.fg }]}>{children}</Text>;
};

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14, paddingBottom: 140 },
  withFooter: { paddingBottom: 24 },
  fixed: { flex: 1, padding: 16, gap: 12 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', gap: 10 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  section: { fontSize: TYPE.section, fontWeight: '800', marginTop: 4 },
  body: { fontSize: TYPE.body, lineHeight: 23 },
  small: { fontSize: TYPE.small, lineHeight: 19 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
});
