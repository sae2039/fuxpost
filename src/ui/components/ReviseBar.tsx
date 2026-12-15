/** @file ReviseBar.tsx — Chips under a self-written letter: "Korrigieren" and "Ton anpassen" (tone chips); the AI's result is shown first and only replaces the text on "Übernehmen". */
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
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
 * Revision tools of the own-letter page.
 * @param props The letter as typed and what to do with an accepted result.
 */
export const ReviseBar = ({ draft, onApply }: { draft: DraftContent; onApply: (revised: DraftContent, tone?: Tone) => void }) => {
  const t = useT();
  const connected = useApp((s) => Boolean(s.settings.aiConnection));
  const run = useApp((s) => s.run);
  const showToast = useApp((s) => s.showToast);
  const nav = useRootNavigation();
  const [showTones, setShowTones] = useState(false);
  const [needAi, setNeedAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DraftContent | null>(null);
  const [resultTone, setResultTone] = useState<Tone | undefined>(undefined);

  /** Asks the AI; without connection or text it explains what is missing. */
  const revise = async (mode: 'correct' | 'tone', tone?: Tone) => {
    if (busy) return;
    if (!draft.body.trim()) { showToast(t('letter.emptyText')); return; }
    if (!connected) { setNeedAi(true); return; }
    setNeedAi(false);
    setBusy(true);
    setResult((await run((d) => reviseLetterWithAi(d, draft, mode, tone))) ?? null);
    setResultTone(mode === 'tone' ? tone : undefined);
    setBusy(false);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Chip label={busy ? t('revise.busy') : t('revise.correct')} icon="sparkle" onPress={() => void revise('correct')} />
        <Chip label={t('revise.tone')} icon="write" selected={showTones} onPress={() => setShowTones(!showTones)} />
      </View>
      {showTones ? <ToneChips value={null} onChange={(tone) => void revise('tone', tone)} /> : null}
      {needAi ? (
        <Card>
          <BodyText>{t('newLetter.needAi')}</BodyText>
          <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={() => nav.openAiConnect()} />
        </Card>
      ) : null}
      {result ? (
        <Card>
          <SmallText>{t('revise.result')}</SmallText>
          <BodyText>{result.body}</BodyText>
          <Button label={t('revise.apply')} icon="check" onPress={() => { onApply({ ...draft, body: result.body }, resultTone); setResult(null); }} />
          <Button label={t('revise.discard')} variant="ghost" onPress={() => setResult(null)} />
        </Card>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
