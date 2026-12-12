/** @file letterStyles.ts — Shared styles of the letter card and its parts. */
import { StyleSheet } from 'react-native';
import { TYPE } from '../../theme/tokens';

/** Styles used by LetterScreen and its sections. */
export const letterStyles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  folder: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  senderRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 12.5, fontWeight: '800' },
  sender: { flex: 1, fontSize: TYPE.body, fontWeight: '600' },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  todo: { fontSize: 20, fontWeight: '700', lineHeight: 27 },
  banner: { flexDirection: 'row', gap: 10, borderRadius: 14, padding: 14, alignItems: 'flex-start' },
  bannerText: { flex: 1, fontSize: TYPE.body, fontWeight: '600', lineHeight: 22 },
  factRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  factTexts: { flex: 1, gap: 3 },
  factValue: { fontSize: TYPE.section, fontWeight: '800' },
  quote: { fontSize: TYPE.small, fontStyle: 'italic' },
  received: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: TYPE.small, lineHeight: 20 },
  divider: { height: 1 },
  pay: { borderRadius: 12, padding: 12, gap: 4 },
  body: { fontSize: TYPE.body },
  explanation: { lineHeight: 23 },
  small: { fontSize: TYPE.small },
  actionBar: { flexDirection: 'row', gap: 10, alignItems: 'center', borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10 },
  doneText: { flex: 1, fontSize: TYPE.body, fontWeight: '800' },
});
