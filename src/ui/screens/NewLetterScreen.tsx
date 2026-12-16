/** @file NewLetterScreen.tsx — New letter: describe the matter; either Fuxi (AI) writes the whole letter, or the template is detected and up to three short fields follow (spec W4, W5, K8, K5). */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import { detectTemplate, NEW_LETTER_EXAMPLES, NEW_TEMPLATE_FIELDS, NEW_TEMPLATE_KEY, NEUTRALITY_KEY, type NewTemplate } from '../../domain/templates';
import { writeLetterWithAi } from '../../services/letterWriter';
import type { Tone } from '../../domain/tone';
import type { DraftContent } from '../../domain/types';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText, SmallText, SectionTitle } from '../components/Screen';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { SegmentTabs } from '../components/SegmentTabs';
import { ToneChips } from '../components/ToneChips';
import { ReviseBar } from '../components/ReviseBar';
import { TextField } from '../components/TextField';
import { useOpenEditor } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'NewLetter'>;

/**
 * Builds the initial field values of a template.
 * @param t Template.
 */
const defaultsOf = (t: NewTemplate): Record<string, string> => Object.fromEntries(NEW_TEMPLATE_FIELDS[t].map((f) => [f.id, f.defaultValue]));

/**
 * "Fuxi schreibt den Brief (KI)": asks the user's AI for the whole letter, or explains that an AI connection is needed.
 * @param props The description and the wanted tone (or null).
 */
const AiWriteButton = ({ description, tone }: { description: string; tone: Tone | null }) => {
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
    const draft = await run((d) => writeLetterWithAi(d, description, undefined, tone ?? undefined));
    setBusy(false);
    if (draft) openEditor({ kind: 'ai', draft, request: { description, tone: tone ?? undefined } });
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

/** The letter as typed on the page "Selbst schreiben". */
const EMPTY_DRAFT: DraftContent = { to: '', subject: '', body: '' };
/** Owner id of the AI lock for the letter typed on this page. */
const OWN_LETTER_ID = 'own-letter';

/**
 * "Selbst schreiben": recipient, subject and text by hand; the AI only helps on request (correct, change the tone).
 */
const OwnLetter = ({ draft, setDraft }: { draft: DraftContent; setDraft: (d: DraftContent) => void }) => {
  const t = useT();
  const openEditor = useOpenEditor();
  const working = useApp((s) => s.revise.owner === OWN_LETTER_ID);
  return (
    <>
      <TextField label={t('newLetter.ownTo')} value={draft.to} onChangeText={(to) => setDraft({ ...draft, to })} multiline />
      <TextField label={t('newLetter.ownSubject')} value={draft.subject} onChangeText={(subject) => setDraft({ ...draft, subject })} />
      <TextField label={t('newLetter.ownBody')} value={draft.body} onChangeText={(body) => setDraft({ ...draft, body })} multiline busyLabel={working ? t('revise.working') : undefined} />
      <ReviseBar draft={draft} onApply={setDraft} owner={OWN_LETTER_ID} />
      <Button label={t('newLetter.ownNext')} icon="write" disabled={!draft.body.trim()} onPress={() => openEditor({ kind: 'ai', draft })} />
    </>
  );
};

/**
 * "Mit KI": description, example chips, tone and the two ways on (AI writes, or pick a template).
 * @param props The description with its setter and the handler for "Weiter" (template).
 */
const AiLetterForm = ({ description, setDescription, next }: { description: string; setDescription: (d: string) => void; next: () => void }) => {
  const t = useT();
  const [tone, setTone] = useState<Tone | null>(null);
  // A tapped example is kept in German (AI request, template detection) but shown in the language of the app until the user edits it.
  const example = NEW_LETTER_EXAMPLES.find((ex) => ex.german === description);
  return (
    <>
      <TextField label={t('newLetter.what')} value={example ? t(example.key) : description} onChangeText={setDescription} multiline placeholder={t('newLetter.placeholder')} />
      <SmallText>{t('newLetter.examples')}</SmallText>
      <View style={styles.chips}>
        {NEW_LETTER_EXAMPLES.map((ex) => <Chip key={ex.german} label={t(ex.key)} selected={description === ex.german} onPress={() => setDescription(ex.german)} />)}
      </View>
      <SmallText>{t('newLetter.aiHint')}</SmallText>
      <SmallText>{t('newLetter.tone')}</SmallText>
      <ToneChips value={tone} onChange={(chosen) => setTone(tone === chosen ? null : chosen)} />
      <AiWriteButton description={description} tone={tone} />
      <SmallText>{t('newLetter.orTemplate')}</SmallText>
      <Button label={t('common.next')} variant="secondary" disabled={!description.trim()} onPress={next} />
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
  const [mode, setMode] = useState<'ai' | 'own'>('ai');
  const [ownDraft, setOwnDraft] = useState<DraftContent>(EMPTY_DRAFT);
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
      {!template ? <SegmentTabs tabs={[{ id: 'ai', label: t('newLetter.modeAi') }, { id: 'own', label: t('newLetter.modeOwn') }]} value={mode} onChange={setMode} /> : null}
      {!template && mode === 'own' ? <OwnLetter draft={ownDraft} setDraft={setOwnDraft} /> : null}
      {!template && mode === 'ai' ? <AiLetterForm description={description} setDescription={setDescription} next={next} /> : null}
      {template ? (
        <>
          <SmallText>{t('newLetter.detected', { name: t(NEW_TEMPLATE_KEY[template]) })}</SmallText>
          <SectionTitle>{t('newLetter.fieldsLeft', { n: NEW_TEMPLATE_FIELDS[template].length })}</SectionTitle>
          {NEW_TEMPLATE_FIELDS[template].map((f) => (
            <TextField key={f.id} label={t(f.labelKey)} fixedLtr={f.fixedLtr} value={f.defaultKey && answers[f.id] === f.defaultValue ? t(f.defaultKey) : (answers[f.id] ?? '')} onChangeText={(v) => setAnswers({ ...answers, [f.id]: v })} />
          ))}
          <Button label={t('newLetter.write')} icon="write" onPress={() => openEditor({ kind: 'new', template, description, answers })} />
          <SmallText>{t(NEUTRALITY_KEY)}</SmallText>
        </>
      ) : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
