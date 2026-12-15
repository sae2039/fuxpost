/** @file OriginalSheet.tsx — Original view: all scanned pages, the OCR text with deadline and amount quotes marked, share as PDF (spec A6, S6). */
import React, { useEffect, useState } from 'react';
import { Image, Text, StyleSheet } from 'react-native';
import { DEFAULT_PAPER } from '../../domain/paper';
import { useApp, useDeps } from '../../state/AppContext';
import type { Page } from '../../data/letterRepository';
import type { Letter } from '../../domain/types';
import { highlightRanges } from '../../domain/search';
import { escapeHtml } from '../../domain/din5008';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useLetter } from '../hooks';

/**
 * Builds the HTML of the original for the PDF: page images, then the text.
 * @param letter Letter. @param pages Scanned pages.
 */
const originalHtml = (letter: Letter, pages: Page[]): string =>
  `<html><body style="font-family:sans-serif">${pages.map((p) => `<img src="${escapeHtml(p.imagePath)}" style="width:100%;page-break-after:always"/>`).join('')}` +
  `<h2>${escapeHtml(letter.title)}</h2><p style="white-space:pre-wrap">${escapeHtml(letter.originalText)}</p></body></html>`;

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

  useEffect(() => {
    let alive = true;
    // The stored images are encrypted: show readable temporary copies.
    void deps.repo.listPages(letterId)
      .then((list) => Promise.all(list.map(async (p) => ({ ...p, imagePath: await deps.files.view(p.imagePath).catch(() => p.imagePath) }))))
      .then((p) => { if (alive) setPages(p); });
    return () => { alive = false; };
  }, [deps, letterId]);

  if (!letter) return null;
  const text = letter.originalText;
  const ranges = highlightRanges(text, [letter.dueSource ?? '', letter.amountSource ?? '']);

  /** Creates a PDF of the original and opens the share dialog. */
  const share = async () => {
    try {
      await deps.output.share(await deps.output.htmlToPdf(originalHtml(letter, pages), DEFAULT_PAPER));
    } catch {
      showToast('Teilen hat nicht geklappt.');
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
    <BottomSheet title="Original-Brief" fuxi="reading" onClose={close} testID="sheet-original">
      {pages.map((p) => (
        <Image key={p.id} source={{ uri: p.imagePath }} accessibilityLabel={`Seite ${p.number}`} resizeMode="contain" style={[styles.page, { backgroundColor: c.card }]} />
      ))}
      <Text selectable style={[styles.text, { color: c.text }]}>{parts}</Text>
      <Button label="Als PDF teilen" icon="send" onPress={() => void share()} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  page: { width: '100%', aspectRatio: 0.707, borderRadius: 12 },
  text: { fontSize: TYPE.body, lineHeight: 23 },
});
