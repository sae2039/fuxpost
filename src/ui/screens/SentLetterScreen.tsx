/** @file SentLetterScreen.tsx — A sent letter from the archive: recipient, date, way and the letter in the layout it was sent in. */
import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useDeps } from '../../state/AppContext';
import { SEND_WAY_KEY } from '../../services/sendService';
import { printSent, shareSentPdf, saveSentPdf, emailSent } from '../../services/sentOutput';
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
import { useErrorText, useT } from '../i18n';

type Props = NativeStackScreenProps<RootStackParamList, 'SentLetter'>;

/**
 * Sent-letter screen.
 * @param props Id of the send record.
 */
// fallow-ignore-next-line complexity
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
  const deps = useDeps();
  const showToast = useApp((s) => s.showToast);
  const errorText = useErrorText();
  if (!record) return <Screen testID="screen-sent-letter" title={t('sentLetter.title')} onBack={() => navigation.goBack()}>{null}</Screen>;
  /** Copies the letter back into an editable draft and opens it. */
  const editAgain = async () => {
    const draft = await run((d) => reopenSentAsDraft(d, record.id));
    if (draft) nav.openEditor(draft.source, draft.id);
  };
  /**
   * Runs one output action; a failure shows a message and changes nothing.
   * @param action What to do.
   */
  const output = async (action: () => Promise<void>) => {
    try { await action(); } catch (e) { showToast(errorText(e)); }
  };
  /** Asks for a folder (nothing is remembered) and saves the letter there as PDF; closing the dialog does nothing. */
  const savePdf = () => output(async () => {
    const folder = await deps.picker.pickSaveFolder();
    if (folder) showToast(t('toast.savedAs', { name: await saveSentPdf(deps, record.id, folder) }));
  });
  const at = new Date(record.sentAt);
  const senderNames = Object.fromEntries(senders.map((s) => [s.id, s.name]));
  const thread = letter ? buildThread({ letter, letters, drafts: sent }) : buildFreeThread({ draft: record, letters, drafts: sent, senderNames });

  return (
    <Screen testID="screen-sent-letter" title={record.subject || t('sentLetter.title')} onBack={() => navigation.goBack()} fuxi="archive">
      <SmallText>{`${t('sentLetter.meta', { to: record.to, date: `${formatGerman(at)} · ${formatTime(at)}` })}\n${t(SEND_WAY_KEY[record.way])}`}</SmallText>
      <LetterPreview
        layout={record.layout}
        draft={{ to: record.to, subject: record.subject, body: record.body }}
        profile={record.sender?.profile ?? profile}
        signaturePath={record.sender ? record.sender.signaturePath : signaturePath}
        date={at}
        reference={record.sender ? record.sender.reference : letter?.reference ?? null}
        paper={record.paper}
      />
      <Button label={t('send.print')} icon="printer" variant="secondary" onPress={() => void output(() => printSent(deps, record.id))} />
      <Button label={t('send.pdf')} icon="send" onPress={() => void output(() => shareSentPdf(deps, record.id))} />
      <Button label={t('sentLetter.savePdf')} icon="fileText" variant="secondary" onPress={() => void savePdf()} />
      <Button label={t('send.email')} icon="mail" variant="secondary" onPress={() => void output(() => emailSent(deps, record.id))} />
      <ChatThread entries={thread} currentId={record.id} onOpen={(e) => (e.kind === 'sent' ? nav.openSentLetter(e.id) : nav.openLetter(e.id))} />
      {letter ? <Button label={t('sent.toLetter')} variant="secondary" onPress={() => nav.openLetter(letter.id)} /> : null}
      <Button label={t('sentLetter.editAsDraft')} icon="write" variant="secondary" onPress={() => void editAgain()} />
      <DeleteButton label={t('common.delete')} question={t('sentLetter.deleteQ')} onConfirm={() => void run((d) => deleteSentLetter(d, record.id)).then(() => navigation.goBack())} />
    </Screen>
  );
};
