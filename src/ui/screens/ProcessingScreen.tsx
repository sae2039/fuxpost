/** @file ProcessingScreen.tsx — "Fuxi liest deinen Brief …": runs the capture pipeline with four visible steps, then opens the letter or explains the problem (spec E3, K1). */
import React, { useEffect, useRef, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp, useDeps } from '../../state/AppContext';
import { processLetter, type ProcessResult } from '../../services/processLetter';
import type { RootStackParamList } from '../navigation/types';
import { Button } from '../components/Button';
import { Fuxi } from '../icons/Fuxi';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/** The four steps shown while processing. */
const PROCESSING_STEPS = [
  'Text auf dem Handy erkennen & sensible Nummern schützen',
  'Absender, Frist und Betrag finden',
  'In einfachen Sätzen erklären',
  'Passenden Ordner vorschlagen',
];

/** Messages for captures that did not become a letter. */
const FAILURE_TEXT: Record<'unreadable' | 'not_a_letter' | 'error', string> = {
  unreadable: 'Ich kann den Brief schlecht lesen – bitte noch einmal bei mehr Licht fotografieren.',
  not_a_letter: 'Das sieht nicht wie ein Brief oder Dokument aus.',
  error: 'Da ist etwas schiefgelaufen. Bitte versuch es noch einmal.',
};

type Props = NativeStackScreenProps<RootStackParamList, 'Processing'>;

/**
 * Processing screen.
 * @param props Captured page paths and source.
 */
export const ProcessingScreen = ({ route, navigation }: Props) => {
  const { imagePaths, source } = route.params;
  const c = useTheme();
  const insets = useSafeAreaInsets();
  const deps = useDeps();
  const refresh = useApp((s) => s.refresh);
  const openSheet = useApp((s) => s.openSheet);
  const updateSettings = useApp((s) => s.updateSettings);
  const settings = useApp((s) => s.settings);
  const [step, setStep] = useState(0);
  const [failure, setFailure] = useState<keyof typeof FAILURE_TEXT | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    /**
     * Shows the text that would go to the AI and waits for "Senden" or "Nicht senden".
     * @param text Filtered text.
     */
    const confirmSend = (text: string) => new Promise<boolean>((resolve) => {
      openSheet({
        kind: 'aiPreview',
        text,
        resolve: (ok) => {
          if (!ok) { resolve(false); return; }
          void updateSettings({ aiPreviewSeen: true }).then(() => resolve(true));
        },
      });
    });
    // The preview appears only once, and only when the user's own AI is connected.
    const askFirst = settings.aiConnection !== null && !settings.aiPreviewSeen;

    /** Runs the pipeline and decides where to go next. */
    const go = async () => {
      let result: ProcessResult;
      try {
        result = await processLetter({ ...deps, onProgress: setStep, confirmSend: askFirst ? confirmSend : undefined }, { imagePaths, source });
      } catch {
        setFailure('error');
        return;
      }
      await refresh();
      if (result.kind === 'unreadable' || result.kind === 'not_a_letter') { setFailure(result.kind); return; }
      if (result.kind === 'letter') navigation.replace('Letter', { letterId: result.letterId, askFolder: result.askFolder, learnedFolder: result.learnedFolder });
      else if (result.kind === 'advertising') navigation.replace('Letter', { letterId: result.letterId, advertising: true });
      else navigation.replace('Letter', { letterId: result.letterId });
    };
    void go();
  }, []);

  if (failure) {
    return (
      <View testID="screen-processing" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 40 }]}>
        <Icon name="alert" size={48} color={c.traffic.yellow.dot} />
        <Text style={[styles.title, { color: c.text }]}>{FAILURE_TEXT[failure]}</Text>
        <Button label="Noch einmal scannen" icon="camera" onPress={() => { navigation.goBack(); openSheet({ kind: 'import' }); }} />
        <Button label="Zurück" variant="ghost" onPress={() => navigation.goBack()} />
      </View>
    );
  }

  return (
    <View testID="screen-processing" style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 40 }]}>
      <Fuxi mood="reading" size={140} />
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Fuxi liest deinen Brief …</Text>
      <View style={styles.steps}>
        {PROCESSING_STEPS.map((s, i) => {
          const done = step > i + 1;
          const active = step === i + 1;
          return (
            <View key={s} style={styles.step} accessibilityLabel={`${s}${done ? ', fertig' : active ? ', läuft' : ''}`}>
              <View style={[styles.mark, { backgroundColor: done ? c.traffic.green.dot : active ? c.accent : c.border }]}>
                {done ? <Icon name="check" size={14} color="#FFFFFF" strokeWidth={3} /> : null}
              </View>
              <Text style={[styles.stepText, { color: done || active ? c.text : c.muted }]}>{s}</Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.note, { color: c.muted }]}>Name, Anschrift und sensible Nummern werden auf dem Handy durch Platzhalter ersetzt, bevor etwas das Gerät verlässt.</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', gap: 18, paddingHorizontal: 24 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  steps: { alignSelf: 'stretch', gap: 14 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, fontSize: TYPE.body },
  note: { fontSize: TYPE.small, textAlign: 'center' },
});
