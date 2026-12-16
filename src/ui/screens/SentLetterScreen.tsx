/** @file SentLetterScreen.tsx — A sent letter from the archive: recipient, date, way and the letter in the layout it was sent in. */
import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import { SEND_WAY_LABEL } from '../../services/sendService';
import { deleteSentLetter, reopenSentAsDraft } from '../../services/workDrafts';
import { DeleteButton } from '../components/DeleteButton';
import { formatGerman, formatTime } from '../../domain/dates';
import { buildFreeThread, buildThread } from '../../domain/thread';
import { ChatThread } from '../components/ChatThread';
import type { RootStackParamList } from '../navigation/types';
import { Screen, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { LetterPreview } from '../components/LetterPreview';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'SentLetter'>;

/**
 * Sent-letter screen.
 * @param props Id of the send record.
 */
export const SentLetterScreen = ({ route, navigation }: Props) => {
  const t = useT();
  const nav = useRootNavigation();
  const run = useApp((s) => s.run);
  const record = useApp((s) => s.sent.find((d) => d.id === route.params.sentId));
  const profile = useApp((s) => s.settings.profile);
  const signaturePath = useApp((s) => s.settings.signaturePath);
  const letter = useApp((s) => (record?.letterId ? s.letters.find((l) => l.id === record.letterId) : undefined));
  const letters = useApp((s) => s.letters);
  const sent = useApp((s) => s.sent);
  const senders = useApp((s) => s.senders);
  if (!record) return <Screen testID="screen-sent-letter" title={t('sentLetter.title')} onBack={() => navigation.goBack()}>{null}</Screen>;
  /** Copies the letter back into an editable draft and opens it. */
  const editAgain = async () => {
    const draft = await run((d) => reopenSentAsDraft(d, record.id));
    if (draft) nav.openEditor(draft.source, draft.id);
  };
  const at = new Date(record.sentAt);
  const senderNames = Object.fromEntries(senders.map((s) => [s.id, s.name]));
  const thread = letter ? buildThread({ letter, letters, drafts: sent }) : buildFreeThread({ draft: record, letters, drafts: sent, senderNames });

  return (
    <Screen testID="screen-sent-letter" title={record.subject || t('sentLetter.title')} onBack={() => navigation.goBack()} fuxi="archive">
      <SmallText>{`${t('sentLetter.meta', { to: record.to, date: `${formatGerman(at)} · ${formatTime(at)}` })}\n${SEND_WAY_LABEL[record.way]}`}</SmallText>
      <LetterPreview
        layout={record.layout}
        draft={{ to: record.to, subject: record.subject, body: record.body }}
        profile={profile}
        signaturePath={signaturePath}
        date={at}
        reference={letter?.reference ?? null}
        paper={record.paper}
      />
      <ChatThread entries={thread} currentId={record.id} onOpen={(e) => (e.kind === 'sent' ? nav.openSentLetter(e.id) : nav.openLetter(e.id))} />
      {letter ? <Button label={t('sent.toLetter')} variant="secondary" onPress={() => nav.openLetter(letter.id)} /> : null}
      <Button label="Als Entwurf bearbeiten" icon="write" variant="secondary" onPress={() => void editAgain()} />
      <DeleteButton label="Löschen" question="Diesen gesendeten Brief endgültig aus dem Protokoll löschen?" onConfirm={() => void run((d) => deleteSentLetter(d, record.id)).then(() => navigation.goBack())} />
    </Screen>
  );
};
