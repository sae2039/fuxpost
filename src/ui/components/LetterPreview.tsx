/** @file LetterPreview.tsx — Always-light paper preview of a letter in one of the ten layouts; mirrors renderLetterHtml of the PDF. */
import React, { useState } from 'react';
import { Text, View, StyleSheet, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DraftContent, Profile } from '../../domain/types';
import { DEFAULT_PAPER, LAYOUT_LOOK, MODERN_ACCENT, paperMm, type HeaderForm, type LetterLayout, type LookFamily, type PaperFormat } from '../../domain/letterLayouts';
import { formatGerman } from '../../domain/dates';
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
 * Subject, body and signature, shared by all layouts.
 * @param props Draft, signature and an optional subject accent.
 */
const LetterBody = ({ draft, signaturePath, accent }: { draft: DraftContent; signaturePath: string | null; accent?: boolean }) => (
  <>
    <Text style={[styles.subject, accent ? styles.subjectAccent : null]}>{draft.subject}</Text>
    <Text style={styles.body}>{draft.body}</Text>
    <Signature path={signaturePath} />
  </>
);

/**
 * DIN 5008: return line, address window, sender block on the right.
 * @param props Preview inputs.
 */
const Din5008 = ({ draft, profile, signaturePath, date, reference }: PreviewProps) => (
  <View testID="preview-din5008" style={styles.paper}>
    <Text style={styles.returnLine}>{[profile.name, profile.street, profile.city].filter(Boolean).join(' · ')}</Text>
    <View style={styles.head}>
      <Text style={styles.address}>{draft.to}</Text>
      <View style={styles.senderBlock}>
        {[profile.name, profile.street, profile.city, profile.phone, profile.email].filter(Boolean).map((line, i) => (
          <Text key={i} style={styles.senderLine}>{line}</Text>
        ))}
        <Text style={[styles.senderLine, styles.date]}>{placeDate(profile, date)}</Text>
        {reference ? <Text style={[styles.senderLine, styles.bold]}>{`Ihr Zeichen: ${reference}`}</Text> : null}
      </View>
    </View>
    <LetterBody draft={draft} signaturePath={signaturePath} />
  </View>
);

/**
 * Modern: orange head bar with the sender, accent line at the subject.
 * @param props Preview inputs.
 */
const Modern = ({ draft, profile, signaturePath, date, reference }: PreviewProps) => (
  <View testID="preview-modern" style={[styles.paper, styles.noPad]}>
    <View style={styles.bar}>
      <Text style={styles.barName}>{profile.name}</Text>
      <Text style={styles.barLine}>{[profile.street, profile.city, profile.phone, profile.email].filter(Boolean).join(' · ')}</Text>
    </View>
    <View style={styles.inner}>
      <View style={styles.head}>
        <Text style={styles.addressPlain}>{draft.to}</Text>
        <View style={styles.senderBlock}>
          <Text style={styles.senderLine}>{placeDate(profile, date)}</Text>
          {reference ? <Text style={[styles.senderLine, styles.bold]}>{`Ihr Zeichen: ${reference}`}</Text> : null}
        </View>
      </View>
      <LetterBody draft={draft} signaturePath={signaturePath} accent />
    </View>
  </View>
);

/**
 * Schlicht: sender at the top left, recipient, date, no lines or colour.
 * @param props Preview inputs.
 */
const Minimal = ({ draft, profile, signaturePath, date, reference }: PreviewProps) => (
  <View testID="preview-minimal" style={styles.paper}>
    <Text style={styles.minimalSender}>{[profile.name, profile.street, profile.city].filter(Boolean).join('\n')}</Text>
    <Text style={styles.addressPlain}>{draft.to}</Text>
    <Text style={[styles.senderLine, styles.left]}>{`${placeDate(profile, date)}${reference ? ` · Ihr Zeichen: ${reference}` : ''}`}</Text>
    <LetterBody draft={draft} signaturePath={signaturePath} />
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
  right: () => ({ alignItems: 'flex-end' }),
  frame: (a) => ({ borderWidth: 1, borderColor: a, padding: 8, alignItems: 'center' }),
};

/**
 * The other styled layouts (Klassisch, Elegant, Nordisch, Kompakt, Dezent, Akzentlinie, Formell): header form, accent colour and font come from LAYOUT_LOOK.
 * @param props Preview inputs.
 */
const Styled = ({ layout, draft, profile, signaturePath, date, reference }: PreviewProps) => {
  const look = LAYOUT_LOOK[layout];
  const font = FAMILY_STYLE[look.family];
  const text = { fontSize: Math.round(12 * look.scale * 10) / 10, lineHeight: Math.round(18 * look.scale) };
  const contact = [profile.street, profile.city, profile.phone, profile.email].filter(Boolean).join(' · ');
  return (
    <View testID={`preview-${layout}`} style={[styles.paper, look.header === 'side' ? { borderLeftWidth: 4, borderLeftColor: look.accent } : null]}>
      {look.header === 'plain' ? (
        <Text style={[styles.minimalSender, font]}>{[profile.name, profile.street, profile.city].filter(Boolean).join('\n')}</Text>
      ) : (
        <View style={[styles.styledHead, { borderBottomColor: look.accent }, HEAD_STYLE[look.header](look.accent)]}>
          <Text style={[styles.styledName, font, look.header === 'bar' ? { color: '#FFFFFF' } : null]}>{profile.name}</Text>
          <Text style={[styles.styledContact, { color: look.header === 'bar' ? '#FFFFFF' : look.accent }]}>{contact}</Text>
        </View>
      )}
      <Text style={[styles.addressPlain, font]}>{draft.to}</Text>
      <Text style={[styles.senderLine, font]}>{`${placeDate(profile, date)}${reference ? ` · Ihr Zeichen: ${reference}` : ''}`}</Text>
      <Text style={[styles.subject, font, { borderLeftWidth: 3, borderColor: look.accent, paddingLeft: 8 }]}>{draft.subject}</Text>
      <Text style={[styles.body, font, text]}>{draft.body}</Text>
      <Signature path={signaturePath} />
    </View>
  );
};

/**
 * The chosen layout on its paper.
 * @param props Preview inputs.
 */
const Sheet = (props: PreviewProps) => {
  if (props.layout === 'modern') return <Modern {...props} />;
  if (props.layout === 'minimal') return <Minimal {...props} />;
  if (props.layout !== 'din5008') return <Styled {...props} />;
  return <Din5008 {...props} />;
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
  paper: { flexGrow: 1, backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#E6DCD0', padding: 22, gap: 12, direction: 'ltr' },
  noPad: { padding: 0, overflow: 'hidden' },
  inner: { padding: 22, gap: 12 },
  returnLine: { fontSize: 9, color: MUTED, borderBottomWidth: 1, borderColor: '#C9CED8', alignSelf: 'flex-start', paddingBottom: 2 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  address: { fontSize: 12, lineHeight: 17, color: INK, width: 170, minHeight: 68, borderWidth: 1, borderStyle: 'dashed', borderColor: '#E6DCD0', padding: 6 },
  addressPlain: { fontSize: 12, lineHeight: 17, color: INK, flexShrink: 1 },
  senderBlock: { alignItems: 'flex-end', flexShrink: 1 },
  senderLine: { fontSize: 11, lineHeight: 16, color: '#3A4458', textAlign: 'right' },
  left: { textAlign: 'left' },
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
  subjectAccent: { borderLeftWidth: 3, borderColor: MODERN_ACCENT, paddingLeft: 8 },
  body: { fontSize: 12, lineHeight: 18, color: INK },
  signature: { marginTop: -4 },
});
