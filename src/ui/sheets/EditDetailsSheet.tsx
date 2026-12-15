/** @file EditDetailsSheet.tsx — Change title, sender and todo of a letter after the scan (K9). */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import { editLetterDetails } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { useLetter } from '../hooks';

/**
 * Sheet to correct title, sender name and todo of a letter.
 * @param props Letter id.
 */
export const EditDetailsSheet = ({ letterId }: { letterId: string }) => {
  const letter = useLetter(letterId);
  const senderName = useApp((s) => s.senders.find((x) => x.id === letter?.senderId)?.name ?? '');
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const [title, setTitle] = useState(letter?.title ?? '');
  const [sender, setSender] = useState(senderName);
  const [todo, setTodo] = useState(letter?.todo ?? '');
  if (!letter) return null;

  /** Stores the new values. */
  const save = async () => {
    close();
    await run((d) => editLetterDetails(d, letterId, { title, todo, senderName: sender }), 'Gespeichert');
  };

  return (
    <BottomSheet title="Angaben ändern" fuxi="reading" onClose={close} testID="sheet-edit-details">
      <TextField label="Titel" value={title} onChangeText={setTitle} />
      <TextField label="Absender" value={sender} onChangeText={setSender} />
      <TextField label="Aufgabe" value={todo} onChangeText={setTodo} multiline />
      <Button label="Speichern" onPress={() => void save()} disabled={!title.trim() || !sender.trim()} />
    </BottomSheet>
  );
};
