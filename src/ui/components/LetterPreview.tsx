/** @file LetterPreview.tsx — Always-light paper preview of a letter in one of the ten layouts; mirrors renderLetterHtml of the PDF. */
import React, { createContext, useContext, useState } from 'react';
import { Text, View, StyleSheet, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DraftContent, Profile } from '../../domain/types';
import { DEFAULT_PAPER, LAYOUT_LOOK, MODERN_ACCENT, paperMm, type HeaderForm, type LetterLayout, type LookFamily, type PaperFormat } from '../../domain/letterLayouts';
import { formatGerman } from '../../domain/dates';
import { letterDirection, referenceLabel, type Dir } from '../../domain/letterDirection';
import { SIGNATURE_BOX } from './SignaturePad';

const INK = '#1F2A44';
const MUTED = '#5B6475';

type PreviewProps = {
  layout: LetterLayout;
  draft: DraftContent;
  profile: Profile;
  signaturePath: string | null;
  date: Date;
  reference: string | null;
  /** Sheet format; the paper keeps its proportions (A4 upright when missing). */
  paper?: PaperFormat;
};

/**
 * Place and date line ("Berlin, 15.11.2026").
 * @param p Profile. @param date Letter date.
 */
const placeDate = (p: Profile, date: Date): string => {
  const town = p.city.replace(/^\d+\s*/, '');
  return `${town ? `${town}, ` : ''}${formatGerman(date)}`;
};

/** Writing direction of the letter on the paper (from its own text, not from the app language). */
const DirContext = createContext<Dir>('ltr');

/**
 * Text that starts at the start edge of the letter: left for left-to-right letters, right for right-to-left ones.
 * @param props Text props; a later style (for example centered) wins.
 */
const T = ({ style, ...rest }: TextProps) => {
  const dir = useContext(DirContext);
  return <Text {...rest} style={[{ textAlign: dir === 'rtl' ? 'right' : 'left', writingDirection: dir }, style]} />;
};

/**
 * Joins parts of one line (contact data): " · " in left-to-right letters, one part per line in right-to-left ones so Latin values keep their order.
 * @param parts Parts without empty ones. @param dir Letter direction.
 */
const joinParts = (parts: string[], dir: Dir): string => parts.join(dir === 'rtl' ? '\n' : ' · ');

/**
 * Line with the reference of the answered letter ("Ihr Zeichen: AZ 1"), in the language of the letter.
 * @param draft Letter. @param reference Reference or null.
 */
const referenceLine = (draft: DraftContent, reference: string | null): string | null => (reference ? `${referenceLabel(draft)}: ${reference}` : null);

/**
 * Reference and place/date for the styled layouts.
 * @param draft Letter. @param reference Reference or null. @param placed Place and date. @param dir Letter direction.
 */
const metaLine = (draft: DraftContent, reference: string | null, placed: string, dir: Dir): string => joinParts([referenceLine(draft, reference), placed].filter((x): x is string => Boolean(x)), dir);

/**
 * Drawn signature under the text.
 * @param props SVG path or null.
 */
const Signature = ({ path }: { path: string | null }) => (path ? (
  <View testID="signature" style={styles.signature}>
    <Svg width={175} height={62} viewBox={`0 0 ${SIGNATURE_BOX.width} ${SIGNATURE_BOX.height}`}>
      <Path d={path} fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>
) : null);

/**
 * Accent bar at the start edge of the subject.
 * @param color Accent colour.
 */
const accentEdge = (color: string): TextStyle => ({ borderStartWidth: 3, borderStartColor: color, paddingStart: 8 });

/**
 * Subject, body and signature, shared by all layouts.
 * @param props Draft, signature and the optional accent colour of the subject.
 */
const LetterBody = ({ draft, signaturePath, accent }: { draft: DraftContent; signaturePath: string | null; accent?: string }) => (
  <>
    <T style={[styles.subject, accent ? accentEdge(accent) : null]}>{draft.subject}</T>
    <T style={styles.body}>{draft.body}</T>
    <Signature path={signaturePath} />
  </>
);

/**
 * DIN 5008: return line and address window stay at the physical left (window envelope), the sender block at the right; only the text follows the letter.
 * @param props Preview inputs.
 */
const Din5008 = ({ draft, profile, signaturePath, date, reference, dir }: PreviewProps & { dir: Dir }) => {
  const refLine = referenceLine(draft, reference);
  return (
    <View testID="preview-din5008" style={[styles.paper, { direction: dir }]}>
      <View testID="preview-din5008-window" style={styles.window}>
        <T testID="preview-din5008-return" style={styles.returnLine}>{[profile.name, profile.street, profile.city].filter(Boolean).join(' · ')}</T>
        <View testID="preview-din5008-head" style={styles.head}>
          <T style={styles.address}>{draft.to}</T>
          <View style={[styles.senderBlock, { alignItems: dir === 'rtl' ? 'flex-end' : 'flex-start' }]}>
            {[profile.name, profile.street, profile.city, profile.phone, profile.email].filter(Boolean).map((line, i) => (
              <T key={i} style={styles.senderLine}>{line}</T>
            ))}
            <T style={[styles.senderLine, styles.date]}>{placeDate(profile, date)}</T>
            {refLine ? <T style={[styles.senderLine, styles.bold]}>{refLine}</T> : null}
          </View>
        </View>
      </View>
      <LetterBody draft={draft} signaturePath={signaturePath} />
    </View>
  );
};

/**
 * Modern: coloured head bar with the sender, recipient, then reference and date, accent line at the subject (same order as the PDF).
 * @param props Preview inputs.
 */
const Modern = ({ draft, profile, signaturePath, date, reference, dir }: PreviewProps & { dir: Dir }) => (
  <View testID="preview-modern" style={[styles.paper, styles.noPad, { direction: dir }]}>
    <View style={styles.bar}>
      <T style={styles.barName}>{profile.name}</T>
      <T style={styles.barLine}>{joinParts([profile.street, profile.city, profile.phone, profile.email].filter(Boolean), dir)}</T>
    </View>
    <View style={styles.inner}>
      <T style={styles.addressPlain}>{draft.to}</T>
      <T testID="preview-modern-meta" style={styles.senderLine}>{metaLine(draft, reference, placeDate(profile, date), dir)}</T>
      <LetterBody draft={draft} signaturePath={signaturePath} accent={MODERN_ACCENT} />
    </View>
  </View>
);

/**
 * Schlicht: sender at the top, recipient, date, no bar.
 * @param props Preview inputs.
 */
const Minimal = ({ draft, profile, signaturePath, date, reference, dir }: PreviewProps & { dir: Dir }) => (
  <View testID="preview-minimal" style={[styles.paper, { direction: dir }]}>
    <T style={styles.minimalSender}>{[profile.name, profile.street, profile.city].filter(Boolean).join('\n')}</T>
    <T style={styles.addressPlain}>{draft.to}</T>
    <T style={styles.senderLine}>{metaLine(draft, reference, placeDate(profile, date), dir)}</T>
    <LetterBody draft={draft} signaturePath={signaturePath} accent={LAYOUT_LOOK.minimal.accent} />
  </View>
);

/** Font style per type face (the device picks its own serif and monospace font). */
const FAMILY_STYLE: Record<LookFamily, TextStyle | null> = { sans: null, serif: { fontFamily: 'serif' }, mono: { fontFamily: 'monospace' } };

/** Extra look of the sender block per header form. */
const HEAD_STYLE: Record<HeaderForm, (accent: string) => ViewStyle> = {
  bar: (a) => ({ backgroundColor: a, marginHorizontal: -22, marginTop: -22, paddingHorizontal: 22, paddingTop: 16 }),
  plain: () => ({}),
  line: () => ({}),
  side: () => ({}),
  center: () => ({ alignItems: 'center' }),
  right: () => ({ alignItems: 'flex-start' }),
  frame: (a) => ({ borderWidth: 1, borderColor: a, padding: 8, alignItems: 'center' }),
};

/**
 * The other styled layouts (Klassisch, Elegant, Nordisch, Kompakt, Dezent, Akzentlinie, Formell): header form, accent colour and font come from LAYOUT_LOOK.
 * @param props Preview inputs.
 */
const Styled = ({ layout, draft, profile, signaturePath, date, reference, dir }: PreviewProps & { dir: Dir }) => {
  const look = LAYOUT_LOOK[layout];
  const font = FAMILY_STYLE[look.family];
  const text = { fontSize: Math.round(12 * look.scale * 10) / 10, lineHeight: Math.round(18 * look.scale) };
  const contact = joinParts([profile.street, profile.city, profile.phone, profile.email].filter(Boolean), dir);
  const centered = look.header === 'center' || look.header === 'frame' ? styles.centerText : null;
  return (
    <View testID={`preview-${layout}`} style={[styles.paper, { direction: dir }, look.header === 'side' ? { borderStartWidth: 4, borderStartColor: look.accent } : null]}>
      {look.header === 'plain' ? (
        <T style={[styles.minimalSender, font]}>{[profile.name, profile.street, profile.city].filter(Boolean).join('\n')}</T>
      ) : (
        <View style={[styles.styledHead, { borderBottomColor: look.accent }, HEAD_STYLE[look.header](look.accent)]}>
          <T style={[styles.styledName, font, centered, look.header === 'bar' ? { color: '#FFFFFF' } : null]}>{profile.name}</T>
          <T style={[styles.styledContact, centered, { color: look.header === 'bar' ? '#FFFFFF' : look.accent }]}>{contact}</T>
        </View>
      )}
      <T style={[styles.addressPlain, font]}>{draft.to}</T>
      <T style={[styles.senderLine, font]}>{metaLine(draft, reference, placeDate(profile, date), dir)}</T>
      <T style={[styles.subject, font, accentEdge(look.accent)]}>{draft.subject}</T>
      <T style={[styles.body, font, text]}>{draft.body}</T>
      <Signature path={signaturePath} />
    </View>
  );
};

/**
 * The chosen layout on its paper.
 * @param props Preview inputs.
 */
const Sheet = (props: PreviewProps) => {
  const dir = letterDirection(props.draft);
  const body = (() => {
    if (props.layout === 'modern') return <Modern {...props} dir={dir} />;
    if (props.layout === 'minimal') return <Minimal {...props} dir={dir} />;
    if (props.layout !== 'din5008') return <Styled {...props} dir={dir} />;
    return <Din5008 {...props} dir={dir} />;
  })();
  return <DirContext.Provider value={dir}>{body}</DirContext.Provider>;
};

/**
 * Paper preview of the chosen layout, as tall as the format asks for at least (A3 and across look different from A4 upright).
 * @param props Layout, draft, profile, signature path, date, the letter reference and the paper format.
 */
export const LetterPreview = (props: PreviewProps) => {
  const [width, setWidth] = useState(0);
  const sheet = paperMm(props.paper ?? DEFAULT_PAPER);
  return (
    <View testID="preview-paper" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ minHeight: (width * sheet.height) / sheet.width }}>
      <Sheet {...props} />
    </View>
  );
};

const styles = StyleSheet.create({
  paper: { flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#E6DCD0', padding: 22, gap: 12 },
  window: { gap: 12, direction: 'ltr' },
  noPad: { padding: 0, overflow: 'hidden' },
  inner: { padding: 22, gap: 12 },
  returnLine: { fontSize: 9, color: MUTED, borderBottomWidth: 1, borderColor: '#C9CED8', alignSelf: 'flex-start', paddingBottom: 2 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, direction: 'ltr' },
  address: { fontSize: 12, lineHeight: 17, color: INK, width: 170, minHeight: 68, borderWidth: 1, borderStyle: 'dashed', borderColor: '#E6DCD0', padding: 6 },
  addressPlain: { fontSize: 12, lineHeight: 17, color: INK, flexShrink: 1 },
  senderBlock: { flexShrink: 1 },
  senderLine: { fontSize: 11, lineHeight: 16, color: '#3A4458' },
  centerText: { textAlign: 'center' },
  date: { marginTop: 8 },
  bold: { fontWeight: '800' },
  bar: { backgroundColor: MODERN_ACCENT, paddingHorizontal: 22, paddingVertical: 14, gap: 2 },
  barName: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  barLine: { color: '#FFFFFF', fontSize: 10 },
  styledHead: { borderBottomWidth: 1, paddingBottom: 8, gap: 2 },
  styledName: { fontSize: 16, fontWeight: '800', color: INK },
  styledContact: { fontSize: 10 },
  minimalSender: { fontSize: 11, lineHeight: 16, color: MUTED },
  subject: { fontSize: 13, fontWeight: '800', color: INK, marginTop: 6 },
  body: { fontSize: 12, lineHeight: 18, color: INK },
  signature: { marginTop: -4 },
});
