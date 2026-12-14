/** @file NewLetterScreen.tsx — New letter: describe the matter; either Fuxi (AI) writes the whole letter, or the template is detected and up to three short fields follow (spec W4, W5, K8, K5). */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import { detectTemplate, NEW_TEMPLATE_FIELDS, NEW_TEMPLATE_LABEL, NEUTRALITY_NOTE, type NewTemplate } from '../../domain/templates';
import { writeLetterWithAi } from '../../services/letterWriter';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText, SmallText, SectionTitle } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { useOpenEditor } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

const EXAMPLES = ['Handyvertrag kündigen', 'Vermieter: Heizung kaputt', 'Neue Adresse mitteilen', 'Vollmacht zum Abholen', 'Fristwahrender Widerspruch'];

type Props = NativeStackScreenProps<RootStackParamList, 'NewLetter'>;

/**
 * Builds the initial field values of a template.
 * @param t Template.
 */
const defaultsOf = (t: NewTemplate): Record<string, string> => Object.fromEntries(NEW_TEMPLATE_FIELDS[t].map((f) => [f.id, f.defaultValue]));

/**
 * "Fuxi schreibt den Brief (KI)": asks the user's AI for the whole letter, or explains that an AI connection is needed.
 * @param props The description and whether it is filled.
 */
const AiWriteButton = ({ description }: { description: string }) => {
  const t = useT();
  const connected = useApp((s) => Boolean(s.settings.aiConnection));
  const run = useApp((s) => s.run);
  const openEditor = useOpenEditor();
  const nav = useRootNavigation();
  const [busy, setBusy] = useState(false);
  const [needAi, setNeedAi] = useState(false);

  /** Writes the letter and opens it in the editor. */
  const write = async () => {
    if (!connected) { setNeedAi(true); return; }
    setBusy(true);
    const draft = await run((d) => writeLetterWithAi(d, description));
    setBusy(false);
    if (draft) openEditor({ kind: 'ai', draft });
  };

  return (
    <>
      <Button label={busy ? t('newLetter.aiBusy') : t('newLetter.ai')} icon="sparkle" disabled={busy || !description.trim()} onPress={() => void write()} />
      {needAi ? (
        <Card>
          <BodyText>{t('newLetter.needAi')}</BodyText>
          <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={() => nav.openAiConnect()} />
        </Card>
      ) : null}
    </>
  );
};

/**
 * New-letter screen.
 * @param props Optional template chosen in the write tab.
 */
export const NewLetterScreen = ({ route, navigation }: Props) => {
  const t = useT();
  const openEditor = useOpenEditor();
  const preset = route.params.template ?? null;
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<NewTemplate | null>(preset);
  const [answers, setAnswers] = useState<Record<string, string>>(preset ? defaultsOf(preset) : {});

  /** Detects the template from the description and shows its fields. */
  const next = () => {
    const tpl = detectTemplate(description);
    setTemplate(tpl);
    setAnswers(defaultsOf(tpl));
  };

  /** Goes back from the fields to the description, or leaves the screen. */
  const back = () => {
    if (template && !preset) { setTemplate(null); return; }
    navigation.goBack();
  };

  return (
    <Screen testID="screen-new-letter" title={t('write.new')} onBack={back} fuxi="reply">
      {!template ? (
        <>
          <TextField label={t('newLetter.what')} value={description} onChangeText={setDescription} multiline placeholder={t('newLetter.placeholder')} />
          <SmallText>{t('newLetter.examples')}</SmallText>
          <View style={styles.chips}>
            {EXAMPLES.map((ex) => <Chip key={ex} label={ex} selected={description === ex} onPress={() => setDescription(ex)} />)}
          </View>
          <SmallText>{t('newLetter.aiHint')}</SmallText>
          <AiWriteButton description={description} />
          <SmallText>{t('newLetter.orTemplate')}</SmallText>
          <Button label={t('common.next')} variant="secondary" disabled={!description.trim()} onPress={next} />
        </>
      ) : (
        <>
          <SmallText>{t('newLetter.detected', { name: NEW_TEMPLATE_LABEL[template] })}</SmallText>
          <SectionTitle>{t('newLetter.fieldsLeft', { n: NEW_TEMPLATE_FIELDS[template].length })}</SectionTitle>
          {NEW_TEMPLATE_FIELDS[template].map((f) => (
            <TextField key={f.id} label={f.label} value={answers[f.id] ?? ''} onChangeText={(v) => setAnswers({ ...answers, [f.id]: v })} />
          ))}
          <Button label={t('newLetter.write')} icon="write" onPress={() => openEditor({ kind: 'new', template, description, answers })} />
          <SmallText>{NEUTRALITY_NOTE}</SmallText>
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
