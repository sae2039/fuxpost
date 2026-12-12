/** @file SendSheet.tsx — "Fertig – drucken oder senden": print, share as PDF or send by mail, only after the user's tap (spec W9, K9). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import type { SendWay } from '../../data/letterRepository';
import { send, type OutgoingLetter } from '../../services/sendService';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import type { IconName } from '../icons/Icon';
import { useRootNavigation } from '../navigation/rootNavigation';

const WAYS: { way: SendWay; label: string; icon: IconName }[] = [
  { way: 'print', label: 'Drucken', icon: 'printer' },
  { way: 'pdf', label: 'Als PDF teilen', icon: 'fileText' },
  { way: 'email', label: 'Als E-Mail senden', icon: 'mail' },
];

/**
 * Send sheet.
 * @param props The letter to send.
 */
export const SendSheet = ({ outgoing }: { outgoing: OutgoingLetter }) => {
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const nav = useRootNavigation();

  /**
   * Sends the letter and shows the send log.
   * @param way Chosen way.
   */
  const go = async (way: SendWay) => {
    close();
    const record = await run((d) => send(d, outgoing, way));
    if (record) nav.showSent(record.id);
  };

  return (
    <BottomSheet title="Drucken oder senden" onClose={close} testID="sheet-send">
      <BodyText muted>Der Brief wird im DIN-5008-Format erstellt und im Archiv unter „Gesendet“ protokolliert.</BodyText>
      {WAYS.map((w) => <Button key={w.way} label={w.label} icon={w.icon} variant={w.way === 'pdf' ? 'primary' : 'secondary'} onPress={() => void go(w.way)} />)}
    </BottomSheet>
  );
};
