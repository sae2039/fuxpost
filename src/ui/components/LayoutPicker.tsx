/** @file LayoutPicker.tsx — Row of letter templates, each with a small paper thumbnail in its own colours; used in the editor and the profile. */
import React from 'react';
import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { LAYOUT_LOOK, LETTER_LAYOUTS, type HeaderForm, type LetterLayout } from '../../domain/letterLayouts';
import type { MessageKey } from '../../i18n/translate';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { TYPE } from '../theme/tokens';

/** Message key of each layout name. */
const LAYOUT_NAME: Record<LetterLayout, MessageKey> = {
  din5008: 'layout.din5008', modern: 'layout.modern', minimal: 'layout.minimal', klassisch: 'layout.klassisch', elegant: 'layout.elegant', nordisch: 'layout.nordisch',
  kompakt: 'layout.kompakt', dezent: 'layout.dezent', akzentlinie: 'layout.akzentlinie', formal: 'layout.formal',
  sachlich: 'layout.sachlich', business: 'layout.business', magazin: 'layout.magazin', rahmen: 'layout.rahmen', seitenband: 'layout.seitenband', tintenblau: 'layout.tintenblau',
  waldgruen: 'layout.waldgruen', weinrot: 'layout.weinrot', schreibmaschine: 'layout.schreibmaschine', grossschrift: 'layout.grossschrift',
};

/** Small stripes that show the header form on the thumbnail. */
const THUMB_HEAD: Record<HeaderForm, (accent: string) => React.ReactElement | null> = {
  bar: (a) => <View style={[styles.bar, { backgroundColor: a }]} />,
  plain: (a) => <View style={[styles.name, { backgroundColor: a, marginTop: 4 }]} />,
  side: () => null,
  frame: (a) => <View style={[styles.frame, { borderColor: a }]}><View style={[styles.name, { backgroundColor: a }]} /></View>,
  line: (a) => <View style={[styles.headLine, { borderBottomColor: a, alignItems: 'flex-start' }]}><View style={[styles.name, { backgroundColor: a }]} /></View>,
  center: (a) => <View style={[styles.headLine, { borderBottomColor: a, alignItems: 'center' }]}><View style={[styles.name, { backgroundColor: a }]} /></View>,
  right: (a) => <View style={[styles.headLine, { borderBottomColor: a, alignItems: 'flex-end' }]}><View style={[styles.name, { backgroundColor: a }]} /></View>,
};

/**
 * Tiny paper with the header form and accent colour of a layout.
 * @param props layout.
 */
const Thumb = ({ layout }: { layout: LetterLayout }) => {
  const { header, accent } = LAYOUT_LOOK[layout];
  return (
    <View style={[styles.paper, header === 'side' ? { borderLeftWidth: 4, borderLeftColor: accent } : null]}>
      {THUMB_HEAD[header](accent)}
      <View style={styles.line} />
      <View style={[styles.line, styles.short]} />
      <View style={[styles.subject, { backgroundColor: accent }]} />
      <View style={styles.line} />
      <View style={styles.line} />
    </View>
  );
};

/**
 * Template choice.
 * @param props Chosen layout and change handler.
 */
export const LayoutPicker = ({ layout, onChange }: { layout: LetterLayout; onChange: (l: LetterLayout) => void }) => {
  const c = useTheme();
  const t = useT();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {LETTER_LAYOUTS.map((l) => {
        const selected = layout === l;
        return (
          <Pressable
            key={l}
            testID={`layout-${l}`}
            onPress={() => onChange(l)}
            accessibilityRole="button"
            accessibilityLabel={t(LAYOUT_NAME[l])}
            accessibilityState={{ selected }}
            style={[styles.card, { borderColor: selected ? c.accent : c.border, backgroundColor: selected ? c.tint : c.card }]}
          >
            <Thumb layout={l} />
            <Text style={[styles.label, { color: c.text }]}>{t(LAYOUT_NAME[l])}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: { gap: 10, paddingVertical: 4 },
  card: { alignItems: 'center', gap: 6, borderWidth: 2, borderRadius: 14, padding: 8, width: 84 },
  label: { fontSize: TYPE.small, fontWeight: '700', textAlign: 'center' },
  paper: { width: 52, height: 68, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D9DDE5', borderRadius: 3, padding: 5, gap: 4, overflow: 'hidden' },
  bar: { height: 9, marginHorizontal: -5, marginTop: -5 },
  headLine: { borderBottomWidth: 1, paddingBottom: 3 },
  frame: { borderWidth: 1, padding: 2, alignItems: 'center' },
  name: { height: 4, width: 22, borderRadius: 2 },
  line: { height: 2, backgroundColor: '#C9CED8', borderRadius: 1 },
  short: { width: '60%' },
  subject: { height: 3, width: '45%', borderRadius: 1, marginTop: 2 },
});
