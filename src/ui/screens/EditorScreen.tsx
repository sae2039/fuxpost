/** @file EditorScreen.tsx — Letter editor: AI-draft badge, recipient/subject/text fields, rewrite styles or AI tone and "neu generieren", twenty layouts and paper format with preview, autosaved draft, send button (spec W6–W8, K6–K9, F1). */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useDeps } from '../../state/AppContext';
import type { DraftContent } from '../../domain/types';
import type { DraftStyle } from '../../domain/draft';
import type { Tone } from '../../domain/tone';
import type { WorkDraft } from '../../data/letterRepository';
import { saveDraft, deleteWorkDraft, regenerateDraft } from '../../services/workDrafts';
import type { LetterLayout } from '../../domain/letterLayouts';
import type { RootStackParamList } from '../navigation/types';
import { buildDraft, type DraftSource } from '../draftSource';
import { Screen, FooterBar, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { ReviseBar } from '../components/ReviseBar';
import { DeleteButton } from '../components/DeleteButton';
import { LetterPreview } from '../components/LetterPreview';
import { useLetterData } from '../hooks';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';
import { LayoutPicker } from '../components/LayoutPicker';
import { PaperPicker } from '../components/PaperPicker';
import type { PaperFormat } from '../../domain/paper';

const STYLES: { style: DraftStyle; label: MessageKey }[] = [
  { style: 'standard', label: 'style.standard' },
  { style: 'shorter', label: 'style.shorter' },
  { style: 'politer', label: 'style.politer' },
  { style: 'simpler', label: 'style.simpler' },
];
const EMPTY_DRAFT: DraftContent = { to: '', subject: '', body: '' };

type Props = NativeStackScreenProps<RootStackParamList, 'Editor'>;

/**
 * Paper choice that shows a tap at once and builds the next tap on it, also while the first one is still being saved.
 * @returns The paper to show and the handler that remembers a change.
 */
const usePaperChoice = () => {
  const stored = useApp((s) => s.settings.paper);
  const updateSettings = useApp((s) => s.updateSettings);
  const [pending, setPending] = useState<PaperFormat | null>(null);
  const last = useRef(0);
  const latest = useRef(stored);
  latest.current = pending ?? stored;
  const choose = (change: Partial<PaperFormat>) => {
    const mine = ++last.current;
    const next = { ...latest.current, ...change };
    latest.current = next;
    setPending(next);
    void updateSettings({ paper: next }).finally(() => { if (mine === last.current) setPending(null); });
  };
  return { paper: pending ?? stored, choose };
};

/**
 * Layout choice; the choice is remembered for the next letter.
 * @param props Current layout and change handler.
 */
const LayoutChips = ({ layout, onChange }: { layout: LetterLayout; onChange: (l: LetterLayout) => void }) => {
  const t = useT();
  const { paper, choose } = usePaperChoice();
  return (
    <>
      <SmallText>{t('editor.layout')}</SmallText>
      <LayoutPicker layout={layout} onChange={onChange} />
      <PaperPicker paper={paper} onChange={choose} />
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
  const paper = useApp((s) => s.settings.paper);
  const openSheet = useApp((s) => s.openSheet);
  return (
    <>
      <LetterPreview layout={layout} draft={draft} profile={profile} signaturePath={signaturePath} date={today} reference={reference} paper={paper} />
      <Button label={signaturePath ? t('editor.signatureChange') : t('editor.signatureAdd')} variant="ghost" icon="signature" onPress={() => openSheet({ kind: 'signature' })} />
      {layout === 'din5008' && paper.size === 'a4' && paper.orientation === 'portrait' ? <SmallText>{t('editor.window')}</SmallText> : null}
    </>
  );
};

type EditPaneProps = {
  /** Id of the draft: the AI lock and proposal belong to it. */
  draftId: string;
  draft: DraftContent; onChange: (d: DraftContent) => void; style: DraftStyle; onRewrite: ((s: DraftStyle) => void) | null;
  /** Writes the AI letter again from the stored request; null when there is none. */
  onRegenerate: (() => void) | null; busy: boolean; writing: boolean;
  /** Remembers the tone the AI used last, so "neu generieren" keeps it. */
  onTone: (tone: Tone) => void;
};

/**
 * Fields An/Betreff/Brieftext, the four rewrite styles of template letters, or the AI tools (tone, new generation) of AI and own letters.
 * @param props Draft, change handler, current style, rewrite and regenerate handlers.
 */
const EditPane = ({ draftId, draft, onChange, style, onRewrite, onRegenerate, busy, writing, onTone }: EditPaneProps) => {
  const t = useT();
  const working = useApp((s) => s.revise.owner === draftId);
  return (
    <>
      <TextField label={t('editor.to')} value={draft.to} onChangeText={(v) => onChange({ ...draft, to: v })} multiline />
      <TextField label={t('editor.subject')} value={draft.subject} onChangeText={(v) => onChange({ ...draft, subject: v })} />
      <TextField label={t('editor.body')} value={draft.body} onChangeText={(v) => onChange({ ...draft, body: v })} multiline busyLabel={working ? t('revise.working') : undefined} />
      {onRewrite ? (
        <>
          <SmallText>{t('editor.tone')}</SmallText>
          <View style={styles.row}>
            {STYLES.map((s) => <Chip key={s.style} label={t(s.label)} selected={style === s.style} onPress={() => onRewrite(s.style)} />)}
          </View>
        </>
      ) : (
        <>
          <ReviseBar owner={draftId} draft={draft} onApply={(revised, usedTone) => { onChange(revised); if (usedTone) onTone(usedTone); }} />
          {onRegenerate ? <Button label={writing ? t('reply.customBusy') : 'Neu generieren (ersetzt den Text)'} icon="sparkle" variant="secondary" disabled={busy} onPress={onRegenerate} /> : null}
        </>
      )}
      <SmallText>{t('editor.note')}</SmallText>
    </>
  );
};

/**
 * Id of the received letter this draft answers, or null for a free letter.
 * @param source Draft source. @param stored Stored work draft being continued, if any.
 */
const answeredLetterId = (source: DraftSource, stored: WorkDraft | undefined): string | null => {
  if (stored) return stored.letterId;
  if (source.kind === 'reply' || source.kind === 'ai') return source.letterId ?? null;
  return null;
};

/**
 * Draft state of the editor: text, rewrite style and what the answered letter adds.
 * @param source Draft source. @param stored The stored work draft this editor continues, if any.
 */
const useEditorDraft = (source: DraftSource, stored: WorkDraft | undefined) => {
  const { today, letters, senders } = useLetterData();
  const profile = useApp((s) => s.settings.profile);
  const [style, setStyle] = useState<DraftStyle>(stored?.style ?? 'standard');
  const [draft, setDraft] = useState<DraftContent>(() => stored?.content ?? buildDraft(source, 'standard', letters, senders, profile) ?? EMPTY_DRAFT);
  const letterId = answeredLetterId(source, stored);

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
 * Saves the letter in progress after every change (after 400 ms of quiet) and when the editor closes, so nothing typed is lost.
 * @param work What to store: id, letter, source, text and layout. Returns ensureSaved (before sending) and discard (after sending or deleting).
 */
const useDraftAutosave = (work: { id: string; letterId: string | null; source: DraftSource; draft: DraftContent; layout: LetterLayout; paper: PaperFormat; style: DraftStyle }, saveOnOpen: boolean) => {
  const deps = useDeps();
  const refresh = useApp((s) => s.refreshWorkDrafts);
  const latest = useRef(work);
  latest.current = work;
  const changed = useRef(false);
  const discarded = useRef(false);
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Writes the current state to the database. */
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (discarded.current) return;
    const w = latest.current;
    await saveDraft(deps, { id: w.id, letterId: w.letterId, content: w.draft, layout: w.layout, source: w.source, updatedAt: '', paper: w.paper, style: w.style });
    await refresh();
  }, [deps, refresh]);

  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    changed.current = true;
    timer.current = setTimeout(() => void flush(), 400);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [work.draft, work.layout, work.paper.size, work.paper.orientation, work.style, work.source, flush]);
  // A finished letter (written by the AI or by hand) is stored at once, so leaving the editor never loses it.
  useEffect(() => { if (saveOnOpen) { changed.current = true; void flush(); } }, []);
  useEffect(() => () => { if (changed.current) void flush(); }, [flush]);

  return {
    /** Stores the letter now, also when nothing was changed yet (before print, share or mail). */
    ensureSaved: async () => { changed.current = true; await flush(); },
    /** Stops all further saving (the letter was sent or the draft deleted). */
    discard: () => { discarded.current = true; if (timer.current) clearTimeout(timer.current); },
  };
};

/**
 * The chosen letter layout; a new choice is remembered for the next letter.
 */
const useLayoutChoice = (initial: LetterLayout | undefined) => {
  const savedLayout = useApp((s) => s.settings.letterLayout);
  const updateSettings = useApp((s) => s.updateSettings);
  const [layout, setLayout] = useState<LetterLayout>(initial ?? savedLayout);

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
 * "Neu generieren": lets the AI write the letter again from the stored request and replaces the text; recipient and subject typed while it worked stay.
 * Shares the one AI lock with "Korrigieren" and "Ton anpassen".
 * @param work The letter in progress. @param setDraft Receives the new text.
 */
const useRegenerate = (work: WorkDraft, setDraft: (d: DraftContent) => void) => {
  const run = useApp((s) => s.run);
  const busy = useApp((s) => s.revise.owner !== null);
  const startRevise = useApp((s) => s.startRevise);
  const finishRevise = useApp((s) => s.finishRevise);
  const [writing, setWriting] = useState(false);
  const latest = useRef(work.content);
  latest.current = work.content;
  const available = work.source.kind === 'ai' && Boolean(work.source.request);
  const regenerate = async () => {
    if (!startRevise(work.id)) return;
    const started = work.content;
    setWriting(true);
    let next: DraftContent | undefined;
    try {
      next = await run((d) => regenerateDraft(d, work));
    } finally {
      finishRevise();
      setWriting(false);
    }
    if (next) {
      const now = latest.current;
      setDraft({ to: now.to === started.to ? next.to : now.to, subject: now.subject === started.subject ? next.subject : now.subject, body: next.body });
    }
  };
  return { busy, writing, regenerate: available ? () => void regenerate() : null };
};

/**
 * Where the editor's draft comes from: its id (stable for restored screens), the stored draft it continues and the source with the AI tone last used.
 * @param params Route params of the editor.
 */
const useEditorOrigin = (params: Props['route']['params']) => {
  const deps = useDeps();
  const draftId = useRef(params.draftId ?? deps.ids.next()).current;
  const stored = useApp((s) => s.workDrafts.find((d) => d.id === draftId));
  const startStored = useRef(stored).current;
  const base = startStored?.source ?? params.source;
  const [tone, setTone] = useState<Tone | undefined>(base.kind === 'ai' ? base.request?.tone : undefined);
  const source = useMemo<DraftSource>(() => (base.kind === 'ai' && base.request ? { ...base, request: { ...base.request, tone } } : base), [base, tone]);
  return { draftId, stored, startStored, source, setTone };
};

/**
 * Puts the draft's id into the route (a screen restored after the app lock finds its draft again) and brings back the paper of a continued draft.
 * @param draftId Id of the draft. @param startStored Stored draft being continued. @param routeDraftId Id already in the route. @param setParams Route param setter.
 */
const useContinuedDraft = (draftId: string, startStored: WorkDraft | undefined, routeDraftId: string | undefined, setParams: (p: { draftId: string }) => void) => {
  const paper = useApp((s) => s.settings.paper);
  const updateSettings = useApp((s) => s.updateSettings);
  useEffect(() => {
    if (!routeDraftId) setParams({ draftId });
    const kept = startStored?.paper;
    if (kept && (kept.size !== paper.size || kept.orientation !== paper.orientation)) void updateSettings({ paper: kept });
  }, []);
};

/**
 * Editor screen.
 * @param props Draft source (reply, new letter or AI letter) and the id of a stored draft to continue.
 */
export const EditorScreen = ({ route, navigation }: Props) => {
  const t = useT();
  const run = useApp((s) => s.run);
  const openSheet = useApp((s) => s.openSheet);
  const deps = useDeps();
  const { draftId, stored, startStored, source, setTone } = useEditorOrigin(route.params);
  const paper = useApp((s) => s.settings.paper);
  const { today, draft, setDraft, style, letterId, rewrite, reference, canSend } = useEditorDraft(source, startStored);
  const { layout, chooseLayout } = useLayoutChoice(startStored?.layout);
  const [preview, setPreview] = useState(false);
  const { ensureSaved, discard } = useDraftAutosave({ id: draftId, letterId, source, draft, layout, paper, style }, source.kind === 'ai');
  const { busy, writing, regenerate } = useRegenerate({ id: draftId, letterId, content: draft, layout, source, updatedAt: '' }, setDraft);
  useContinuedDraft(draftId, startStored, route.params.draftId, navigation.setParams);

  /** Stores the letter, then offers print, PDF and mail. */
  const openSend = async () => {
    await ensureSaved();
    openSheet({ kind: 'send', outgoing: { ...draft, letterId, draftId }, layout, onSent: discard });
  };

  /** Deletes the draft for good and leaves the editor. */
  const removeDraft = async () => {
    discard();
    if (stored) await run((d) => deleteWorkDraft(d, draftId));
    navigation.goBack();
  };

  return (
    <Screen
      testID="screen-editor"
      title={t('editor.title')}
      fuxi="reply"
      onBack={() => navigation.goBack()}
      right={<Badge text={t('editor.badge')} tone="info" />}
      footer={<FooterBar><Button grow label={t('editor.send')} icon="send" disabled={!canSend} onPress={() => void openSend()} /></FooterBar>}
    >
      <View style={styles.row}>
        <Chip label={t('editor.edit')} selected={!preview} onPress={() => setPreview(false)} />
        <Chip label={t('editor.preview')} selected={preview} onPress={() => setPreview(true)} />
      </View>
      <LayoutChips layout={layout} onChange={chooseLayout} />
      {preview
        ? <PreviewPane layout={layout} draft={draft} today={today} reference={reference} />
        : <EditPane draftId={draftId} draft={draft} onChange={setDraft} onTone={setTone} style={style} onRewrite={rewrite} onRegenerate={regenerate} busy={busy} writing={writing} />}
      <DeleteButton label="Entwurf löschen" question="Diesen Entwurf endgültig löschen?" onConfirm={() => void removeDraft()} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
