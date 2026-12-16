/** @file OriginalSheet.tsx — Original view: all scanned pages, the OCR text with deadline and amount quotes marked, share or save the scan as PDF without the OCR text (spec A6, S6, K1, K2). */
import React, { useEffect, useState } from 'react';
import { Image, Text, StyleSheet } from 'react-native';
import { useApp, useDeps } from '../../state/AppContext';
import type { Page } from '../../data/letterRepository';
import { highlightRanges } from '../../domain/search';
import { shareOriginal, saveOriginal } from '../../services/originalExport';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useLetter } from '../hooks';
import { contentEdge, useDirection, useT } from '../i18n';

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
  const [pages, setPages] = useState<Page[]>([]);
  const appDirection = useDirection();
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
  const text = letter.originalText;
  const ranges = highlightRanges(text, [letter.dueSource ?? '', letter.amountSource ?? '']);

  /** Creates a PDF of the scanned pages (no OCR text) and opens the share dialog. */
  const share = async () => {
    try {
      await shareOriginal(deps, letterId);
    } catch {
      showToast(t('toast.shareFailed'));
    }
  };

  /** Asks for a folder and saves the PDF of the scanned pages there. */
  const save = async () => {
    try {
      const folder = await deps.picker.pickBackupFolder();
      if (!folder) return;
      showToast(t('toast.savedAs', { name: await saveOriginal(deps, letterId, folder) }));
    } catch {
      showToast(t('toast.saveFailed'));
    }
  };

  const parts: React.ReactNode[] = [];
  let pos = 0;
  ranges.forEach((r, i) => {
    if (r.start > pos) parts.push(text.slice(pos, r.start));
    parts.push(<Text key={i} testID="highlight" style={{ backgroundColor: c.traffic.yellow.bg, color: c.text, fontWeight: '700' }}>{text.slice(r.start, r.end)}</Text>);
    pos = r.end;
  });
  if (pos < text.length) parts.push(text.slice(pos));

  return (
    <BottomSheet title={t('letter.originalLetter')} fuxi="reading" onClose={close} testID="sheet-original">
      {pages.map((p) => (
        <Image key={p.id} source={{ uri: p.imagePath }} accessibilityLabel={t('common.pageN', { n: p.number })} resizeMode="contain" style={[styles.page, { backgroundColor: c.card }]} />
      ))}
      <Text testID="original-text" selectable style={[styles.text, { color: c.text }, contentEdge(text, appDirection)]}>{parts}</Text>
      <Button label={t('common.share')} icon="send" onPress={() => void share()} />
      <Button label={t('common.save')} icon="fileText" variant="secondary" onPress={() => void save()} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  page: { width: '100%', aspectRatio: 0.707, borderRadius: 12 },
  text: { fontSize: TYPE.body, lineHeight: 23 },
});
