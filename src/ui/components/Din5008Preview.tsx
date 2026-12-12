/** @file Din5008Preview.tsx — Always-light paper preview of a DIN 5008 letter: return line, address window, sender block, date, subject, text, signature (spec W8). */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { DraftContent, Profile } from '../../domain/types';
import { formatGerman } from '../../domain/dates';
import { SIGNATURE_BOX } from './SignaturePad';

const INK = '#1F2A44';
const MUTED = '#5B6475';

/**
 * Paper preview; mirrors renderDin5008Html of the PDF.
 * @param props Draft, profile, signature path, date and the letter reference.
 */
export const Din5008Preview = ({ draft, profile, signaturePath, date, reference }: {
  draft: DraftContent; profile: Profile; signaturePath: string | null; date: Date; reference: string | null;
}) => {
  const town = profile.city.replace(/^\d+\s*/, '');
  return (
    <View style={styles.paper} accessibilityLabel="Vorschau DIN 5008">
      <Text style={styles.returnLine}>{[profile.name, profile.street, profile.city].filter(Boolean).join(' · ')}</Text>
      <View style={styles.head}>
        <Text style={styles.address}>{draft.to}</Text>
        <View style={styles.senderBlock}>
          {[profile.name, profile.street, profile.city, profile.phone, profile.email].filter(Boolean).map((line, i) => (
            <Text key={i} style={styles.senderLine}>{line}</Text>
          ))}
          <Text style={[styles.senderLine, styles.date]}>{`${town ? `${town}, ` : ''}${formatGerman(date)}`}</Text>
          {reference ? <Text style={[styles.senderLine, styles.bold]}>{`Ihr Zeichen: ${reference}`}</Text> : null}
        </View>
      </View>
      <Text style={styles.subject}>{draft.subject}</Text>
      <Text style={styles.body}>{draft.body}</Text>
      {signaturePath ? (
        <View testID="signature" style={styles.signature}>
          <Svg width={175} height={62} viewBox={`0 0 ${SIGNATURE_BOX.width} ${SIGNATURE_BOX.height}`}>
            <Path d={signaturePath} fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  paper: { backgroundColor: '#FFFFFF', borderRadius: 8, borderWidth: 1, borderColor: '#E6DCD0', padding: 22, gap: 12 },
  returnLine: { fontSize: 9, color: MUTED, borderBottomWidth: 1, borderColor: '#C9CED8', alignSelf: 'flex-start', paddingBottom: 2 },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  address: { fontSize: 12, lineHeight: 17, color: INK, width: 170, minHeight: 68, borderWidth: 1, borderStyle: 'dashed', borderColor: '#E6DCD0', padding: 6 },
  senderBlock: { alignItems: 'flex-end', flexShrink: 1 },
  senderLine: { fontSize: 11, lineHeight: 16, color: '#3A4458', textAlign: 'right' },
  date: { marginTop: 8 },
  bold: { fontWeight: '800' },
  subject: { fontSize: 13, fontWeight: '800', color: INK, marginTop: 6 },
  body: { fontSize: 12, lineHeight: 18, color: INK },
  signature: { marginTop: -4 },
});
