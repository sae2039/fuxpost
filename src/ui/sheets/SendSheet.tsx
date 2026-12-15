/** @file SendSheet.tsx — "Fertig – drucken oder senden": step 1 prints, shares as PDF or mails in the chosen layout after the user's tap; step 2 asks whether it worked and only then logs it as sent. Closing the sheet keeps the letter in the editor (spec W9, K9, F1, A4). */
import React, { useState } from 'react';
import { useApp } from '../../state/AppContext';
import type { SendWay } from '../../data/letterRepository';
import type { LetterLayout } from '../../domain/letterLayouts';
import { deliverLetter, recordSent, type OutgoingLetter } from '../../services/sendService';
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

type SendSheetProps = { outgoing: OutgoingLetter; layout: LetterLayout; onSent?: () => void };

/**
 * Send sheet.
 * @param props The letter to send, its layout and what to do once it is logged as sent.
 */
export const SendSheet = ({ outgoing, layout, onSent }: SendSheetProps) => {
  const t = useT();
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const nav = useRootNavigation();
  const [delivered, setDelivered] = useState<SendWay | null>(null);

  /**
   * Hands the letter to print, PDF or mail; nothing is logged yet.
   * @param way Chosen way.
   */
  const go = async (way: SendWay) => {
    const ok = await run(async (d) => { await deliverLetter(d, outgoing, way, layout); return true; });
    if (ok) setDelivered(way);
  };

  /** Logs the letter as sent and shows the send log. */
  const markSent = async () => {
    if (!delivered) return;
    close();
    const record = await run((d) => recordSent(d, outgoing, delivered, layout, outgoing.draftId));
    if (!record) return;
    onSent?.();
    nav.showSent(record.id);
  };

  if (delivered) {
    return (
      <BottomSheet title="Hat es geklappt?" fuxi="mailbox" onClose={close} testID="sheet-send">
        <BodyText muted>Erst wenn du es bestätigst, wird der Brief als gesendet abgelegt. Sonst bleibt er als Entwurf erhalten und du kannst ihn weiter bearbeiten.</BodyText>
        <Button label="Als gesendet ablegen" icon="check" onPress={() => void markSent()} />
        <Button label="Weiter bearbeiten" variant="secondary" icon="write" onPress={close} />
      </BottomSheet>
    );
  }
  return (
    <BottomSheet title={t('send.title')} fuxi="mailbox" onClose={close} testID="sheet-send">
      <BodyText muted>{t('send.note')}</BodyText>
      {WAYS.map((w) => <Button key={w.way} label={t(w.label)} icon={w.icon} variant={w.way === 'pdf' ? 'primary' : 'secondary'} onPress={() => void go(w.way)} />)}
    </BottomSheet>
  );
};
