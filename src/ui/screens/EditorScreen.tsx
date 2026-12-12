/** @file EditorScreen.tsx — Letter editor: AI-draft badge, recipient/subject/text fields, four rewrite styles, three layouts with preview, send button (spec W6–W8, K7–K9, F1). */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import type { DraftContent } from '../../domain/types';
import type { DraftStyle } from '../../domain/draft';
import { LETTER_LAYOUTS, type LetterLayout } from '../../domain/letterLayouts';
import type { RootStackParamList } from '../navigation/types';
import { buildDraft } from '../draftSource';
import { Screen, FooterBar, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { LetterPreview } from '../components/LetterPreview';
import { useLetterData } from '../hooks';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';

const STYLES: { style: DraftStyle; label: MessageKey }[] = [
  { style: 'standard', label: 'style.standard' },
  { style: 'shorter', label: 'style.shorter' },
  { style: 'politer', label: 'style.politer' },
  { style: 'simpler', label: 'style.simpler' },
];
const LAYOUT_LABEL: Record<LetterLayout, MessageKey> = {
  din5008: 'layout.din5008', modern: 'layout.modern', minimal: 'layout.minimal', klassisch: 'layout.klassisch', elegant: 'layout.elegant', nordisch: 'layout.nordisch',
  kompakt: 'layout.kompakt', dezent: 'layout.dezent', akzentlinie: 'layout.akzentlinie', formal: 'layout.formal',
};
const EMPTY_DRAFT: DraftContent = { to: '', subject: '', body: '' };

type Props = NativeStackScreenProps<RootStackParamList, 'Editor'>;

/**
 * Layout choice; the choice is remembered for the next letter.
 * @param props Current layout and change handler.
 */
const LayoutChips = ({ layout, onChange }: { layout: LetterLayout; onChange: (l: LetterLayout) => void }) => {
  const t = useT();
  return (
    <>
      <SmallText>{t('editor.layout')}</SmallText>
      <View style={styles.row}>
        {LETTER_LAYOUTS.map((l) => <Chip key={l} label={t(LAYOUT_LABEL[l])} selected={layout === l} onPress={() => onChange(l)} />)}
      </View>
    </>
  );
};

/**
 * Paper preview with the signature button.
 * @param props Layout, draft, today and the reference of the answered letter.
 */
const PreviewPane = ({ layout, draft, today, reference }: { layout: LetterLayout; draft: DraftContent; today: Date; reference: string | null }) => {
  const t = useT();
  const profile = useApp((s) => s.settings.profile);
  const signaturePath = useApp((s) => s.settings.signaturePath);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <>
      <LetterPreview layout={layout} draft={draft} profile={profile} signaturePath={signaturePath} date={today} reference={reference} />
      <Button label={signaturePath ? t('editor.signatureChange') : t('editor.signatureAdd')} variant="ghost" icon="signature" onPress={() => openSheet({ kind: 'signature' })} />
      <SmallText>{t('editor.window')}</SmallText>
    </>
  );
};

type EditPaneProps = { draft: DraftContent; onChange: (d: DraftContent) => void; style: DraftStyle; onRewrite: ((s: DraftStyle) => void) | null };

/**
 * Fields An/Betreff/Brieftext and the four rewrite styles (not for AI letters).
 * @param props Draft, change handler, current style and rewrite handler.
 */
const EditPane = ({ draft, onChange, style, onRewrite }: EditPaneProps) => {
  const t = useT();
  return (
    <>
      <TextField label={t('editor.to')} value={draft.to} onChangeText={(v) => onChange({ ...draft, to: v })} multiline />
      <TextField label={t('editor.subject')} value={draft.subject} onChangeText={(v) => onChange({ ...draft, subject: v })} />
      <TextField label={t('editor.body')} value={draft.body} onChangeText={(v) => onChange({ ...draft, body: v })} multiline />
      {onRewrite ? (
        <>
          <SmallText>{t('editor.tone')}</SmallText>
          <View style={styles.row}>
            {STYLES.map((s) => <Chip key={s.style} label={t(s.label)} selected={style === s.style} onPress={() => onRewrite(s.style)} />)}
          </View>
        </>
      ) : null}
      <SmallText>{t('editor.note')}</SmallText>
    </>
  );
};

/**
 * Draft state of the editor: text, rewrite style and what the answered letter adds.
 * @param source Draft source.
 */
const useEditorDraft = (source: Props['route']['params']['source']) => {
  const { today, letters, senders } = useLetterData();
  const profile = useApp((s) => s.settings.profile);
  const [style, setStyle] = useState<DraftStyle>('standard');
  const [draft, setDraft] = useState<DraftContent>(() => buildDraft(source, 'standard', letters, senders, profile) ?? EMPTY_DRAFT);
  const letterId = source.kind === 'reply' ? source.letterId : null;

  /**
   * Rewrites the text in another style (manual edits of the text are replaced).
   * @param s Style.
   */
  const rewrite = (s: DraftStyle) => {
    setStyle(s);
    const next = buildDraft(source, s, letters, senders, profile);
    if (next) setDraft({ ...draft, body: next.body });
  };

  return {
    today, draft, setDraft, style, letterId,
    rewrite: source.kind === 'ai' ? null : rewrite,
    reference: letters.find((l) => l.id === letterId)?.reference ?? null,
    canSend: Boolean(draft.to.trim() && draft.body.trim()),
  };
};

/**
 * The chosen letter layout; a new choice is remembered for the next letter.
 */
const useLayoutChoice = () => {
  const savedLayout = useApp((s) => s.settings.letterLayout);
  const updateSettings = useApp((s) => s.updateSettings);
  const [layout, setLayout] = useState<LetterLayout>(savedLayout);

  /**
   * Chooses a layout and remembers it.
   * @param l Layout.
   */
  const chooseLayout = (l: LetterLayout) => {
    setLayout(l);
    void updateSettings({ letterLayout: l });
  };

  return { layout, chooseLayout };
};

/**
 * Editor screen.
 * @param props Draft source (reply, new letter or AI letter).
 */
export const EditorScreen = ({ route, navigation }: Props) => {
  const t = useT();
  const openSheet = useApp((s) => s.openSheet);
  const { today, draft, setDraft, style, letterId, rewrite, reference, canSend } = useEditorDraft(route.params.source);
  const { layout, chooseLayout } = useLayoutChoice();
  const [preview, setPreview] = useState(false);

  return (
    <Screen
      testID="screen-editor"
      title={t('editor.title')}
      onBack={() => navigation.goBack()}
      right={<Badge text={t('editor.badge')} tone="info" />}
      footer={<FooterBar><Button grow label={t('editor.send')} icon="send" disabled={!canSend} onPress={() => openSheet({ kind: 'send', outgoing: { ...draft, letterId }, layout })} /></FooterBar>}
    >
      <View style={styles.row}>
        <Chip label={t('editor.edit')} selected={!preview} onPress={() => setPreview(false)} />
        <Chip label={t('editor.preview')} selected={preview} onPress={() => setPreview(true)} />
      </View>
      <LayoutChips layout={layout} onChange={chooseLayout} />
      {preview
        ? <PreviewPane layout={layout} draft={draft} today={today} reference={reference} />
        : <EditPane draft={draft} onChange={setDraft} style={style} onRewrite={rewrite} />}
    </Screen>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
