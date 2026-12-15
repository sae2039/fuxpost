/** @file ReviseBar.tsx — Chips under a self-written letter: "Korrigieren" and "Ton anpassen" (tone chips); the AI's result is shown first and only replaces the text on "Übernehmen". */
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { useApp } from '../../state/AppContext';
import { reviseLetterWithAi } from '../../services/letterWriter';
import type { DraftContent } from '../../domain/types';
import type { Tone } from '../../domain/tone';
import { Card, BodyText, SmallText } from './Screen';
import { Button } from './Button';
import { Chip } from './Chip';
import { ToneChips } from './ToneChips';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

/**
 * The AI run behind "Korrigieren" and the tone chips: takes the single AI lock for the letter, asks the AI and leaves the proposal in the store.
 * @param owner Id of the letter. @param draft The letter as typed.
 * @returns revise(mode, tone) and whether the AI connection is missing (to show the connect hint).
 */
const useReviseRun = (owner: string, draft: DraftContent) => {
  const t = useT();
  const connected = useApp((s) => Boolean(s.settings.aiConnection));
  const run = useApp((s) => s.run);
  const showToast = useApp((s) => s.showToast);
  const startRevise = useApp((s) => s.startRevise);
  const finishRevise = useApp((s) => s.finishRevise);
  const [needAi, setNeedAi] = useState(false);

  /** Asks the AI; without connection or text it explains what is missing, without taking the lock. */
  const revise = async (mode: 'correct' | 'tone', tone?: Tone) => {
    if (!draft.body.trim()) { showToast(t('letter.emptyText')); return; }
    if (!connected) { setNeedAi(true); return; }
    if (!startRevise(owner)) return;
    setNeedAi(false);
    let revised: DraftContent | undefined;
    try {
      revised = await run((d) => reviseLetterWithAi(d, draft, mode, tone));
    } finally {
      finishRevise(revised ? { body: revised.body, tone: mode === 'tone' ? tone : undefined } : undefined);
    }
  };
  return { revise, needAi };
};

/**
 * Revision tools of a letter text.
 * @param props The letter as typed, what to do with an accepted result, and the id of the letter (the lock and the proposal belong to it).
 */
export const ReviseBar = ({ draft, onApply, owner }: { draft: DraftContent; onApply: (revised: DraftContent, tone?: Tone) => void; owner: string }) => {
  const t = useT();
  const running = useApp((s) => s.revise.owner);
  const result = useApp((s) => (s.revise.result?.owner === owner ? s.revise.result : null));
  const clearResult = useApp((s) => s.clearReviseResult);
  const nav = useRootNavigation();
  const [showTones, setShowTones] = useState(false);
  const { revise, needAi } = useReviseRun(owner, draft);
  const busy = running !== null;
  const mine = running === owner;

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Chip label={mine ? t('revise.busy') : t('revise.correct')} icon="sparkle" disabled={busy} onPress={() => void revise('correct')} />
        <Chip label={t('revise.tone')} icon="write" selected={showTones} disabled={busy} onPress={() => setShowTones(!showTones)} />
      </View>
      {mine ? <WorkingNote text={t('revise.working')} /> : null}
      {showTones ? <ToneChips value={null} disabled={busy} onChange={(tone) => void revise('tone', tone)} /> : null}
      {needAi ? (
        <Card>
          <BodyText>{t('newLetter.needAi')}</BodyText>
          <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={() => nav.openAiConnect()} />
        </Card>
      ) : null}
      {result ? <ProposalCard body={result.body} busy={busy} onApply={() => { onApply({ ...draft, body: result.body }, result.tone); clearResult(); }} onDiscard={clearResult} /> : null}
    </View>
  );
};

/**
 * The AI's proposal with "Übernehmen" and "Verwerfen".
 * @param props The proposed text, whether an AI run is going on (locks the buttons) and the two actions.
 */
const ProposalCard = ({ body, busy, onApply, onDiscard }: { body: string; busy: boolean; onApply: () => void; onDiscard: () => void }) => {
  const t = useT();
  return (
    <Card>
      <SmallText>{t('revise.result')}</SmallText>
      <BodyText>{body}</BodyText>
      <Button label={t('revise.apply')} icon="check" disabled={busy} onPress={onApply} />
      <Button label={t('revise.discard')} variant="ghost" disabled={busy} onPress={onDiscard} />
    </Card>
  );
};

/**
 * Spinner with "FuxPost arbeitet …", right under the buttons the user just tapped.
 * @param props The text.
 */
const WorkingNote = ({ text }: { text: string }) => {
  const c = useTheme();
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <ActivityIndicator color={c.accent} />
      <SmallText>{text}</SmallText>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
});
