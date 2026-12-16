/** @file ReplyScreen.tsx — Reply to a letter: options that fit the letter type, then 1–2 chip questions, then "Brief schreiben lassen" (spec W1–W3, K7); or the user's own words, which the AI turns into the German letter. */
import React, { useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { replyOptionsFor, REPLY_OPTION_KEY, REPLY_QUESTIONS, NEUTRALITY_KEY, CHOICE_KEY, type ReplyOption } from '../../domain/templates';
import type { RootStackParamList } from '../navigation/types';
import { useApp } from '../../state/AppContext';
import { writeLetterWithAi } from '../../services/letterWriter';
import type { Letter } from '../../domain/types';
import { Screen, Card, BodyText, SmallText } from '../components/Screen';
import { TextField } from '../components/TextField';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useLetter, useOpenEditor, useSender } from '../hooks';

type Props = NativeStackScreenProps<RootStackParamList, 'Reply'>;

/**
 * "Eigene Formulierung": the user writes in their own words (any language); the AI makes the German letter.
 * @param props The letter that is answered.
 */
const CustomReply = ({ letter }: { letter: Letter }) => {
  const t = useT();
  const connected = useApp((s) => Boolean(s.settings.aiConnection));
  const run = useApp((s) => s.run);
  const openEditor = useOpenEditor();
  const nav = useRootNavigation();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [needAi, setNeedAi] = useState(false);

  /** Writes the letter from the user's text and opens it in the editor. */
  const write = async () => {
    if (!connected) { setNeedAi(true); return; }
    setBusy(true);
    const draft = await run((d) => writeLetterWithAi(d, text, { title: letter.title, text: letter.originalText }));
    setBusy(false);
    if (draft) openEditor({ kind: 'ai', draft, letterId: letter.id, request: { description: text, reply: { title: letter.title, text: letter.originalText } } });
  };

  return (
    <Card>
      <TextField label={t('reply.custom')} value={text} onChangeText={setText} multiline placeholder={t('reply.customPlaceholder')} />
      <SmallText>{t('reply.customHint')}</SmallText>
      <Button label={busy ? t('reply.customBusy') : t('reply.customWrite')} icon="sparkle" disabled={busy || !text.trim()} onPress={() => void write()} />
      {needAi ? (
        <>
          <BodyText>{t('newLetter.needAi')}</BodyText>
          <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={() => nav.openAiConnect()} />
        </>
      ) : null}
    </Card>
  );
};

/**
 * Reply screen; keeps option and answers while the editor is open.
 * @param props Letter id.
 */
export const ReplyScreen = ({ route, navigation }: Props) => {
  const c = useTheme();
  const t = useT();
  const letter = useLetter(route.params.letterId);
  const sender = useSender(letter?.senderId);
  const openEditor = useOpenEditor();
  const [option, setOption] = useState<ReplyOption | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  if (!letter) return <Screen testID="screen-reply" title={t('letter.reply')} onBack={() => navigation.goBack()}><Text style={{ color: c.text }}>{t('reply.missing')}</Text></Screen>;

  const questions = option ? REPLY_QUESTIONS[option] : [];
  const ready = option !== null && questions.every((q) => Boolean(answers[q.id]));

  /** Goes back from the questions to the options, or leaves the screen. */
  const back = () => {
    if (option) { setOption(null); setAnswers({}); return; }
    navigation.goBack();
  };

  return (
    <Screen testID="screen-reply" title={t('letter.reply')} onBack={back} fuxi="reply">
      <Text style={[styles.small, { color: c.muted }]}>{`${t('archive.sentTo', { to: sender?.name ?? t('common.senderField') })} · ${letter.title}`}</Text>
      {!option ? (
        <>
          <Text style={[styles.title, { color: c.text }]}>{t('reply.whatToAnswer')}</Text>
          {replyOptionsFor(letter.letterType).map((o) => (
            <Pressable key={o} onPress={() => setOption(o)} accessibilityRole="button" style={[styles.option, { backgroundColor: c.card, borderColor: c.border }]}>
              <Text style={[styles.optionText, { color: c.text }]}>{t(REPLY_OPTION_KEY[o])}</Text>
              <Icon name="chevronRight" color={c.muted} />
            </Pressable>
          ))}
          <CustomReply letter={letter} />
          <Text style={[styles.small, { color: c.muted }]}>{t(NEUTRALITY_KEY)}</Text>
        </>
      ) : (
        <>
          <Text style={[styles.title, { color: c.text }]}>{t(REPLY_OPTION_KEY[option])}</Text>
          {questions.map((q) => (
            <Card key={q.id}>
              <Text style={[styles.question, { color: c.text }]}>{t(q.labelKey)}</Text>
              <View style={styles.chips}>
                {q.choices.map((ch) => (
                  <Chip key={ch} label={CHOICE_KEY[ch] ? t(CHOICE_KEY[ch]) : ch} selected={answers[q.id] === ch} onPress={() => setAnswers({ ...answers, [q.id]: ch })} />
                ))}
              </View>
            </Card>
          ))}
          <Button label={t('newLetter.write')} icon="write" disabled={!ready} onPress={() => openEditor({ kind: 'reply', letterId: letter.id, option, answers })} />
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  small: { fontSize: TYPE.small },
  title: { fontSize: 22, fontWeight: '800' },
  option: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: 16, gap: 10, minHeight: 56 },
  optionText: { flex: 1, fontSize: TYPE.body, fontWeight: '800' },
  question: { fontSize: TYPE.body, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
