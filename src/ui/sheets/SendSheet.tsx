/** @file SendSheet.tsx — "Fertig – drucken oder senden": print, share as PDF or send by mail in the chosen layout, only after the user's tap (spec W9, K9, F1). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import type { SendWay } from '../../data/letterRepository';
import type { LetterLayout } from '../../domain/letterLayouts';
import { send, type OutgoingLetter } from '../../services/sendService';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import type { IconName } from '../icons/Icon';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';

const WAYS: { way: SendWay; label: MessageKey; icon: IconName }[] = [
  { way: 'print', label: 'send.print', icon: 'printer' },
  { way: 'pdf', label: 'send.pdf', icon: 'fileText' },
  { way: 'email', label: 'send.email', icon: 'mail' },
];

/**
 * Send sheet.
 * @param props The letter to send and its layout.
 */
export const SendSheet = ({ outgoing, layout }: { outgoing: OutgoingLetter; layout: LetterLayout }) => {
  const t = useT();
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const nav = useRootNavigation();

  /**
   * Sends the letter and shows the send log.
   * @param way Chosen way.
   */
  const go = async (way: SendWay) => {
    close();
    const record = await run((d) => send(d, outgoing, way, layout));
    if (record) nav.showSent(record.id);
  };

  return (
    <BottomSheet title={t('send.title')} fuxi="mailbox" onClose={close} testID="sheet-send">
      <BodyText muted>{t('send.note')}</BodyText>
      {WAYS.map((w) => <Button key={w.way} label={t(w.label)} icon={w.icon} variant={w.way === 'pdf' ? 'primary' : 'secondary'} onPress={() => void go(w.way)} />)}
    </BottomSheet>
  );
};
