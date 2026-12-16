/** @file DoneSheet.tsx — "Wie hast du es erledigt?": four reasons; marking done deletes the reminders (spec H5, K4). */
import React from 'react';
import { useSheetAction } from '../hooks';
import type { DoneReason } from '../../domain/types';
import { markDone, DONE_REASON_KEY } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import type { IconName } from '../icons/Icon';
import { useT } from '../i18n';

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
  const t = useT();
  const { close, act } = useSheetAction();

  /**
   * Marks the letter done with the reason.
   * @param reason Chosen reason.
   */
  const choose = (reason: DoneReason) => act((d) => markDone(d, letterId, reason), t('toast.doneRemindersDeleted'));

  return (
    <BottomSheet title={t('done.title')} fuxi="done" onClose={close} testID="sheet-done">
      <BodyText muted>{t('done.hint')}</BodyText>
      {REASONS.map((r) => (
        <Button key={r.reason} label={t(DONE_REASON_KEY[r.reason])} icon={r.icon} variant="secondary" onPress={() => void choose(r.reason)} />
      ))}
    </BottomSheet>
  );
};
