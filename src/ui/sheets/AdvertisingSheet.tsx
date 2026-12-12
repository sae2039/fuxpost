/** @file AdvertisingSheet.tsx — Detected advertising: throw away completely (letter, pages, reminders) or keep as info (spec E9, K6). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import { discardAdvertising, keepAdvertising } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { useRootNavigation } from '../navigation/rootNavigation';

/**
 * Advertising sheet.
 * @param props Letter id.
 */
export const AdvertisingSheet = ({ letterId }: { letterId: string }) => {
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const nav = useRootNavigation();

  /** Deletes the advertising and returns to the start screen. */
  const discard = async () => {
    close();
    nav.goHome();
    await run((d) => discardAdvertising(d, letterId), 'Werbung weggeworfen');
  };

  /** Keeps the letter as information without a task. */
  const keep = async () => {
    close();
    await run((d) => keepAdvertising(d, letterId), 'Behalten als Info');
  };

  return (
    <BottomSheet title="Werbung erkannt" onClose={close} testID="sheet-advertising">
      <BodyText>Sieht nach Werbung aus – wegwerfen und nicht archivieren?</BodyText>
      <Button label="Wegwerfen" icon="trash" variant="danger" onPress={() => void discard()} />
      <Button label="Trotzdem behalten" variant="secondary" onPress={() => void keep()} />
    </BottomSheet>
  );
};
