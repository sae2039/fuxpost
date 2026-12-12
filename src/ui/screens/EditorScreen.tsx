/** @file EditorScreen.tsx — Letter editor: AI-draft badge, recipient/subject/text fields, four rewrite styles, DIN 5008 preview, send button (spec W6–W8, K7–K9). */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import type { DraftContent } from '../../domain/types';
import type { DraftStyle } from '../../domain/draft';
import type { RootStackParamList } from '../navigation/types';
import { buildDraft } from '../draftSource';
import { Screen, FooterBar } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { Din5008Preview } from '../components/Din5008Preview';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useNow } from '../hooks';

const STYLES: { style: DraftStyle; label: string }[] = [
  { style: 'standard', label: 'Standard' },
  { style: 'shorter', label: 'Kürzer' },
  { style: 'politer', label: 'Höflicher' },
  { style: 'simpler', label: 'Einfacher' },
];
const EMPTY_DRAFT: DraftContent = { to: '', subject: '', body: '' };

type Props = NativeStackScreenProps<RootStackParamList, 'Editor'>;

/**
 * Editor screen.
 * @param props Draft source (reply or new letter).
 */
export const EditorScreen = ({ route, navigation }: Props) => {
  const { source } = route.params;
  const c = useTheme();
  const today = useNow();
  const letters = useApp((s) => s.letters);
  const senders = useApp((s) => s.senders);
  const profile = useApp((s) => s.settings.profile);
  const signaturePath = useApp((s) => s.settings.signaturePath);
  const openSheet = useApp((s) => s.openSheet);
  const [style, setStyle] = useState<DraftStyle>('standard');
  const [draft, setDraft] = useState<DraftContent>(() => buildDraft(source, 'standard', letters, senders, profile) ?? EMPTY_DRAFT);
  const [preview, setPreview] = useState(false);
  const letterId = source.kind === 'reply' ? source.letterId : null;
  const reference = letterId ? letters.find((l) => l.id === letterId)?.reference ?? null : null;

  /**
   * Rewrites the text in another style (manual edits of the text are replaced).
   * @param s Style.
   */
  const rewrite = (s: DraftStyle) => {
    setStyle(s);
    const next = buildDraft(source, s, letters, senders, profile);
    if (next) setDraft({ ...draft, body: next.body });
  };

  return (
    <Screen
      testID="screen-editor"
      header={<ScreenHeader title="Brief-Editor" onBack={() => navigation.goBack()} right={<Badge text="KI-Entwurf · bitte prüfen" tone="info" />} />}
      footer={<FooterBar><Button grow label="Fertig – drucken oder senden" icon="send" disabled={!draft.to.trim() || !draft.body.trim()} onPress={() => openSheet({ kind: 'send', outgoing: { ...draft, letterId } })} /></FooterBar>}
    >
      <View style={styles.row}>
        <Chip label="Bearbeiten" selected={!preview} onPress={() => setPreview(false)} />
        <Chip label="Vorschau DIN 5008" selected={preview} onPress={() => setPreview(true)} />
      </View>
      {preview ? (
        <>
          <Din5008Preview draft={draft} profile={profile} signaturePath={signaturePath} date={today} reference={reference} />
          <Button label={signaturePath ? 'Unterschrift ändern' : 'Unterschrift hinzufügen'} variant="ghost" icon="signature" onPress={() => openSheet({ kind: 'signature' })} />
          <Text style={[styles.small, { color: c.muted }]}>DIN-5008-Format · passt in einen DIN-lang-Fensterumschlag.</Text>
        </>
      ) : (
        <>
          <TextField label="Empfänger (An)" value={draft.to} onChangeText={(v) => setDraft({ ...draft, to: v })} multiline />
          <TextField label="Betreff" value={draft.subject} onChangeText={(v) => setDraft({ ...draft, subject: v })} />
          <TextField label="Brieftext" value={draft.body} onChangeText={(v) => setDraft({ ...draft, body: v })} multiline />
          <Text style={[styles.small, { color: c.muted }]}>Tonfall umschreiben</Text>
          <View style={styles.row}>
            {STYLES.map((s) => <Chip key={s.style} label={s.label} selected={style === s.style} onPress={() => rewrite(s.style)} />)}
          </View>
          <Text style={[styles.small, { color: c.muted }]}>Fuxi schreibt nur einen Entwurf. Prüfe Empfänger, Betreff und Text, bevor du sendest – keine Rechtsberatung.</Text>
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  small: { fontSize: TYPE.small, lineHeight: 19 },
});
