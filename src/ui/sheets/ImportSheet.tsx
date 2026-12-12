/** @file ImportSheet.tsx — Choice after the scan button: camera (native document scanner), PDF or gallery (spec E1, E2, K1). */
import React from 'react';
import { useApp, useDeps } from '../../state/AppContext';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { useRootNavigation } from '../navigation/rootNavigation';

/**
 * Import sheet; the native scanner brings its own dark camera with edge detection and auto shutter.
 */
export const ImportSheet = () => {
  const deps = useDeps();
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const nav = useRootNavigation();

  /**
   * Gets pages from one source and starts processing; a cancel does nothing.
   * @param source Source name for the timeline. @param pick Port call.
   */
  const capture = async (source: string, pick: () => Promise<string[] | null>) => {
    try {
      const pages = await pick();
      if (!pages || pages.length === 0) return;
      close();
      nav.startProcessing(pages, source);
    } catch {
      showToast('Die Kamera oder Datei konnte nicht geöffnet werden.');
    }
  };

  return (
    <BottomSheet title="Brief hinzufügen" onClose={close} testID="sheet-import">
      <BodyText muted>Fotografiere alle Seiten oder importiere eine Datei.</BodyText>
      <Button label="Kamera" icon="camera" onPress={() => void capture('Kamera', () => deps.scanner.scan())} />
      <Button label="PDF" icon="fileText" variant="secondary" onPress={() => void capture('PDF', () => deps.picker.pickPdf())} />
      <Button label="Galerie" icon="image" variant="secondary" onPress={() => void capture('Galerie', () => deps.picker.pickImage())} />
    </BottomSheet>
  );
};
