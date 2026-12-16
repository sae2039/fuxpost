/** @file AdvertisingSheet.tsx — Detected advertising: throw away completely (letter, pages, reminders) or keep as info (spec E9, K6). */
import { useT } from '../i18n';
import React from 'react';
import { useSheetAction } from '../hooks';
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
  const t = useT();
  const { close, act } = useSheetAction();
  const nav = useRootNavigation();

  /** Deletes the advertising and returns to the start screen. */
  const discard = () => {
    nav.goHome();
    return act((d) => discardAdvertising(d, letterId), t('toast.advertDropped'));
  };

  /** Keeps the letter as information without a task. */
  const keep = () => act((d) => keepAdvertising(d, letterId), t('toast.keptAsInfo'));

  return (
    <BottomSheet title={t('advert.title')} fuxi="bike" onClose={close} testID="sheet-advertising">
      <BodyText>{t('advert.text')}</BodyText>
      <Button label={t('advert.drop')} icon="trash" variant="danger" onPress={() => void discard()} />
      <Button label={t('advert.keep')} variant="secondary" onPress={() => void keep()} />
    </BottomSheet>
  );
};
