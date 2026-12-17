/** @file OriginalSheet.tsx — Original view: only the scanned pages (no OCR text), with print, share and save as one PDF right below them (spec S6, K1, K2, K3). */
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet } from 'react-native';
import { useApp, useDeps } from '../../state/AppContext';
import type { Page } from '../../data/letterRepository';
import { UserError } from '../../domain/userError';
import { printOriginal, shareOriginal, saveOriginal } from '../../services/originalExport';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { useTheme } from '../theme/useTheme';
import { useLetter } from '../hooks';
import { useErrorText, useT } from '../i18n';

/**
 * Original sheet.
 * @param props Letter id.
 */
export const OriginalSheet = ({ letterId }: { letterId: string }) => {
  const c = useTheme();
  const deps = useDeps();
  const letter = useLetter(letterId);
  const close = useApp((s) => s.closeSheet);
  const showToast = useApp((s) => s.showToast);
  const [pages, setPages] = useState<Page[] | null>(null);
  const errorText = useErrorText();
  const t = useT();

  useEffect(() => {
    let alive = true;
    // The stored images are encrypted: show readable temporary copies.
    void deps.repo.listPages(letterId)
      .then((list) => Promise.all(list.map(async (p) => ({ ...p, imagePath: await deps.files.view(p.imagePath).catch(() => p.imagePath) }))))
      .then((p) => { if (alive) setPages(p); else void deps.files.clearViews(); });
    return () => { alive = false; void deps.files.clearViews(); };
  }, [deps, letterId]);

  if (!letter) return null;

  /**
   * Runs an output action; a UserError (unreadable page) shows its own text, anything else the generic one.
   * @param action What to do. @param failed Generic failure text.
   */
  const attempt = async (action: () => Promise<void>, failed: string) => {
    try { await action(); } catch (e) { showToast(e instanceof UserError ? errorText(e) : failed); }
  };

  /** Asks for a folder (once, nothing is remembered) and saves the PDF of the scanned pages there; closing the dialog saves nothing and shows nothing. */
  const save = () => attempt(async () => {
    const folder = await deps.picker.pickSaveFolder();
    if (!folder) return;
    showToast(t('toast.savedAs', { name: await saveOriginal(deps, letterId, folder) }));
  }, t('toast.saveFailed'));

  return (
    <BottomSheet title={t('letter.originalLetter')} fuxi="reading" onClose={close} testID="sheet-original">
      {(pages ?? []).map((p) => (
        <Image key={p.id} source={{ uri: p.imagePath }} accessibilityLabel={t('common.pageN', { n: p.number })} resizeMode="contain" style={[styles.page, { backgroundColor: c.card }]} />
      ))}
      {pages && pages.length === 0 ? <BodyText muted>{t('letter.noScan')}</BodyText> : null}
      {pages && pages.length > 0 ? (
        <>
          <Button label={t('send.print')} icon="printer" variant="secondary" onPress={() => void attempt(() => printOriginal(deps, letterId), t('toast.shareFailed'))} />
          <Button label={t('common.share')} icon="send" onPress={() => void attempt(() => shareOriginal(deps, letterId), t('toast.shareFailed'))} />
          <Button label={t('common.save')} icon="fileText" variant="secondary" onPress={() => void save()} />
        </>
      ) : null}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  page: { width: '100%', aspectRatio: 0.707, borderRadius: 12 },
});
