/** @file DoneSheet.tsx — "Wie hast du es erledigt?": four reasons; marking done deletes the reminders (spec H5, K4). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import type { DoneReason } from '../../domain/types';
import { markDone, DONE_REASON_LABEL } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import type { IconName } from '../icons/Icon';

const REASONS: { reason: DoneReason; icon: IconName }[] = [
  { reason: 'paid', icon: 'creditCard' },
  { reason: 'answered', icon: 'send' },
  { reason: 'nothing_to_do', icon: 'check' },
  { reason: 'filed', icon: 'archive' },
];

/**
 * Done sheet.
 * @param props Letter id.
 */
export const DoneSheet = ({ letterId }: { letterId: string }) => {
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);

  /**
   * Marks the letter done with the reason.
   * @param reason Chosen reason.
   */
  const choose = async (reason: DoneReason) => {
    close();
    await run((d) => markDone(d, letterId, reason), 'Erledigt – Erinnerungen gelöscht');
  };

  return (
    <BottomSheet title="Wie hast du es erledigt?" onClose={close} testID="sheet-done">
      <BodyText muted>Fuxi löscht dann alle Erinnerungen zu diesem Brief.</BodyText>
      {REASONS.map((r) => (
        <Button key={r.reason} label={DONE_REASON_LABEL[r.reason]} icon={r.icon} variant="secondary" onPress={() => void choose(r.reason)} />
      ))}
    </BottomSheet>
  );
};
