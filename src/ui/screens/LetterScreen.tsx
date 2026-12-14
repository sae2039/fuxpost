/** @file LetterScreen.tsx — Letter card in fixed order: head, debit banner, todo, deadline/amount with checks, explanation/original, timeline, action bar (spec H1–H6, A2, A3, S4). */
import React, { useEffect } from 'react';
import { Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import type { Letter, TimelineEvent } from '../../domain/types';
import { deleteLetter } from '../../services/letterActions';
import { buildThread } from '../../domain/thread';
import { ChatThread } from '../components/ChatThread';
import { useRootNavigation } from '../navigation/rootNavigation';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText } from '../components/Screen';
import { useFolderLabel, useT } from '../i18n';
import { Button } from '../components/Button';
import { Icon, folderIcon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { useLetter, useNow } from '../hooks';
import { ActionBar, DebitBanner, ExplanationCard, FactsCard, LetterHead, TimelineCard } from './letter/LetterParts';
import { letterStyles as styles } from './letter/letterStyles';

const NO_EVENTS: TimelineEvent[] = [];

type Props = NativeStackScreenProps<RootStackParamList, 'Letter'>;

/**
 * Opens the follow-up sheet after a scan once (advertising or folder question) and clears the route flags.
 * @param props Route params and navigation of the letter screen.
 */
const useFollowUpAfterScan = ({ route, navigation }: Props) => {
  const { letterId, askFolder, learnedFolder, advertising } = route.params;
  const openSheet = useApp((s) => s.openSheet);
  const showToast = useApp((s) => s.showToast);
  useEffect(() => {
    if (advertising) openSheet({ kind: 'advertising', letterId });
    else if (askFolder) openSheet({ kind: 'folder', letterId });
    if (learnedFolder) showToast(`Automatisch in „${learnedFolder}“ abgelegt`);
    if (advertising || askFolder || learnedFolder) navigation.setParams({ advertising: false, askFolder: false, learnedFolder: null });
  }, []);
};

/**
 * Hint card on the sample letter with the remove button.
 * @param props Letter and what to do after removing.
 */
const SampleNote = ({ letter, onRemoved }: { letter: Letter; onRemoved: () => void }) => {
  const c = useTheme();
  const run = useApp((s) => s.run);
  if (!letter.isSample) return null;

  /** Removes the sample letter. */
  const remove = async () => {
    await run((d) => deleteLetter(d, letter.id), 'Musterbrief entfernt');
    onRemoved();
  };

  return (
    <Card style={{ backgroundColor: c.tint }}>
      <BodyText>Das ist ein Musterbrief zum Ausprobieren.</BodyText>
      <Button label="Musterbrief entfernen" variant="ghost" icon="trash" onPress={() => void remove()} />
    </Card>
  );
};

/**
 * The letter card.
 * @param props Route params (letter id, follow-up sheet after a scan) and navigation.
 */
export const LetterScreen = (props: Props) => {
  const { navigation } = props;
  const { letterId } = props.route.params;
  const c = useTheme();
  const t = useT();
  const folderLabel = useFolderLabel();
  const today = useNow();
  const letter = useLetter(letterId);
  const events = useApp((s) => s.events[letterId] ?? NO_EVENTS);
  const letters = useApp((s) => s.letters);
  const sent = useApp((s) => s.sent);
  const nav = useRootNavigation();
  useFollowUpAfterScan(props);

  if (!letter) return <Screen testID="screen-letter" title="" onBack={() => navigation.goBack()}>{null}</Screen>;

  return (
    <Screen
      testID="screen-letter"
      title={folderLabel(letter.folder)}
      fuxi="reading"
      onBack={() => navigation.goBack()}
      right={<Icon name={folderIcon(letter.folder)} color={c.accentText} />}
      footer={<ActionBar letter={letter} />}
    >
      <SampleNote letter={letter} onRemoved={() => navigation.goBack()} />
      <LetterHead letter={letter} today={today} />
      <Card>
        <Text style={[styles.label, { color: c.muted }]}>{t('letter.todo')}</Text>
        <Text style={[styles.todo, { color: c.text }]}>{letter.todo}</Text>
      </Card>
      <DebitBanner letter={letter} />
      <FactsCard letter={letter} today={today} />
      <ExplanationCard letter={letter} />
      <ChatThread
        entries={buildThread({ letter, letters, drafts: sent })}
        currentId={letter.id}
        onOpen={(e) => (e.kind === 'sent' ? nav.openSentLetter(e.id) : nav.openLetter(e.id))}
      />
      <TimelineCard events={events} />
      <Text style={[styles.hint, { color: c.muted }]}>{t('letter.noLegalAdvice')}</Text>
    </Screen>
  );
};
