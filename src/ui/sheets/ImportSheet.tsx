/** @file ImportSheet.tsx — Choice after the scan button: camera (scan screen with several pages and the Wi-Fi scanner), PDF or gallery (spec E1, E2, K1). */
import React from 'react';
import { useApp, useDeps } from '../../state/AppContext';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

/**
 * Import sheet.
 */
export const ImportSheet = () => {
  const deps = useDeps();
  const t = useT();
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const nav = useRootNavigation();

  /**
   * Gets pages from a file source and starts processing; a cancel does nothing.
   * @param source Source name for the timeline. @param pick Port call.
   */
  const capture = async (source: string, pick: () => Promise<string[] | null>) => {
    try {
      const pages = await pick();
      if (!pages || pages.length === 0) return;
      close();
      nav.startProcessing(pages, source);
    } catch {
      showToast(t('import.failed'));
    }
  };

  return (
    <BottomSheet title={t('import.title')} fuxi="scan" onClose={close} testID="sheet-import">
      <BodyText muted>{t('import.hint')}</BodyText>
      <Button label={t('import.camera')} icon="camera" onPress={() => { close(); nav.openScan(); }} />
      <Button label={t('import.pdf')} icon="fileText" variant="secondary" onPress={() => void capture('PDF', () => deps.picker.pickPdf())} />
      <Button label={t('import.gallery')} icon="image" variant="secondary" onPress={() => void capture('Galerie', () => deps.picker.pickImage())} />
    </BottomSheet>
  );
};
