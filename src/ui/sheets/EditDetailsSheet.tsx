/** @file EditDetailsSheet.tsx — Change title, sender and todo of a letter after the scan (K9). */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { editLetterDetails } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useLetter } from '../hooks';
import { useStoredText, useT } from '../i18n';

/**
 * Sheet to correct title, sender name and todo of a letter.
 * @param props Letter id.
 */
export const EditDetailsSheet = ({ letterId }: { letterId: string }) => {
  const t = useT();
  const storedText = useStoredText();
  const letter = useLetter(letterId);
  const senderName = useApp((s) => s.senders.find((x) => x.id === letter?.senderId)?.name ?? '');
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const [title, setTitle] = useState(letter?.title ?? '');
  const [sender, setSender] = useState(senderName);
  const [todo, setTodo] = useState(storedText(letter?.todo ?? ''));
  if (!letter) return null;

  /** Stores the new values. */
  const save = async () => {
    close();
    await run((d) => editLetterDetails(d, letterId, { title, todo, senderName: sender }), t('common.saved'));
  };

  return (
    <BottomSheet title={t('editDetails.title')} fuxi="reading" onClose={close} testID="sheet-edit-details">
      <TextField label={t('common.titleField')} value={title} onChangeText={setTitle} />
      <TextField label={t('common.senderField')} value={sender} onChangeText={setSender} />
      <TextField label={t('common.taskField')} value={todo} onChangeText={setTodo} multiline />
      <Button label={t('common.save')} onPress={() => void save()} disabled={!title.trim() || !sender.trim()} />
    </BottomSheet>
  );
};
