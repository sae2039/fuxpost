/** @file ScanScreen.tsx — Scan in the app's look: large A4 portrait viewfinder card, round orange shutter, page strip (move, delete), automatic crop, Wi-Fi scanner; "Fertig" turns all pages into one letter. */
import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp, useDeps } from '../../state/AppContext';
import type { RootStackParamList } from '../navigation/types';
import { Screen, FooterBar, Card, BodyText, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { Fuxi } from '../icons/Fuxi';
import { useT } from '../i18n';
import { NetworkScannerPanel } from './NetworkScannerPanel';
import { fitA4 } from './scanLayout';

type Props = NativeStackScreenProps<RootStackParamList, 'Scan'>;

/** Takes one photo with the camera. */
type Capture = () => Promise<string>;

/**
 * Moves one page by one place.
 * @param pages Page paths. @param i Index. @param by -1 forward, +1 back.
 */
const movePage = (pages: string[], i: number, by: -1 | 1): string[] => {
  const j = i + by;
  if (j < 0 || j >= pages.length) return pages;
  const next = [...pages];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
};

/**
 * Small round button on a page thumbnail.
 * @param props Icon, accessibility label and action.
 */
const PageButton = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={[styles.pageButton, { backgroundColor: c.card, borderColor: c.border }]}>
      <Icon name={icon} size={16} color={c.text} />
    </Pressable>
  );
};

/**
 * Horizontal strip of the captured pages.
 * @param props Pages and change handler.
 */
const PageStrip = ({ pages, onChange }: { pages: string[]; onChange: (p: string[]) => void }) => {
  const c = useTheme();
  const t = useT();
  if (pages.length === 0) return null;
  return (
    <ScrollView testID="scan-strip" horizontal showsHorizontalScrollIndicator={false} style={styles.stripScroll} contentContainerStyle={styles.strip}>
      {pages.map((p, i) => (
        <View key={`${p}-${i}`} testID="scan-page" style={[styles.page, { backgroundColor: c.card, borderColor: c.border }]}>
          <Image source={{ uri: p }} style={styles.thumb} resizeMode="cover" />
          <Text style={[styles.pageLabel, { color: c.text }]}>{t('scan.page', { n: i + 1 })}</Text>
          <View style={styles.pageButtons}>
            {i > 0 ? <PageButton icon="back" label={t('scan.forward', { n: i + 1 })} onPress={() => onChange(movePage(pages, i, -1))} /> : null}
            {i < pages.length - 1 ? <PageButton icon="chevronRight" label={t('scan.backward', { n: i + 1 })} onPress={() => onChange(movePage(pages, i, 1))} /> : null}
            <PageButton icon="trash" label={t('scan.delete', { n: i + 1 })} onPress={() => onChange(pages.filter((_, k) => k !== i))} />
          </View>
        </View>
      ))}
    </ScrollView>
  );
};

/**
 * Camera viewfinder with the theme frame, or the permission card.
 * @param props Permission state, capture handler and retry.
 */
const Viewfinder = ({ granted, onReady, onAllow }: { granted: boolean | null; onReady: (c: Capture) => void; onAllow: () => void }) => {
  const c = useTheme();
  const t = useT();
  const { camera } = useDeps();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const size = fitA4(area.width, area.height);
  return (
    <View testID="scan-finder-area" style={styles.finderArea} onLayout={(e) => setArea(e.nativeEvent.layout)}>
      {granted === false ? (
        <Card>
          <Fuxi mood="scan" size={96} />
          <BodyText>{t('scan.permission')}</BodyText>
          <Button label={t('scan.allow')} icon="camera" onPress={onAllow} />
        </Card>
      ) : (
        <View testID="scan-finder" style={[styles.finder, { borderColor: c.accent, backgroundColor: c.tint }, size]}>
          {granted ? <camera.View onReady={onReady} /> : null}
          <View testID="scan-guide" pointerEvents="none" style={[styles.guide, { borderColor: c.card }]} />
        </View>
      )}
    </View>
  );
};

/**
 * Scan screen.
 * @param props Navigation.
 */
export const ScanScreen = ({ navigation }: Props) => {
  const c = useTheme();
  const t = useT();
  const deps = useDeps();
  const showToast = useApp((s) => s.showToast);
  const [pages, setPages] = useState<string[]>([]);
  const [granted, setGranted] = useState<boolean | null>(null);
  const [network, setNetwork] = useState(false);
  const capture = useRef<Capture | null>(null);

  /** Asks for camera access. */
  const ask = async () => setGranted(await deps.camera.requestPermission());
  useEffect(() => { void ask(); }, []);

  /** Takes one page with the camera. */
  const shoot = async () => {
    if (!capture.current) return;
    try {
      const path = await capture.current();
      setPages((p) => [...p, path]);
    } catch {
      showToast(t('import.failed'));
    }
  };

  /** Adds the pages of the native document scanner (edge detection, crop). */
  const autoCrop = async () => {
    try {
      const scanned = await deps.scanner.scan();
      if (scanned && scanned.length > 0) setPages((p) => [...p, ...scanned]);
    } catch {
      showToast(t('import.failed'));
    }
  };

  if (network) {
    return <NetworkScannerPanel onClose={() => setNetwork(false)} onPage={(path) => { setPages((p) => [...p, path]); setNetwork(false); }} />;
  }

  const done = pages.length === 1 ? t('scan.doneOne') : t('scan.doneMany', { n: pages.length });
  return (
    <Screen
      testID="screen-scan"
      title={t('scan.title')}
      fuxi="scan"
      scroll={false}
      onBack={() => navigation.goBack()}
      footer={<FooterBar><Button grow label={done} icon="check" disabled={pages.length === 0} onPress={() => navigation.replace('Processing', { imagePaths: pages, source: 'Kamera' })} /></FooterBar>}
    >
      <Viewfinder granted={granted} onReady={(cap) => { capture.current = cap; }} onAllow={() => void ask()} />
      <SmallText>{t('scan.hint')}</SmallText>
      <View style={styles.controls}>
        <Button grow label={t('scan.network')} icon="printer" variant="secondary" onPress={() => setNetwork(true)} />
        <Pressable onPress={() => void shoot()} disabled={!granted} accessibilityRole="button" accessibilityLabel={t('scan.shutter')} style={[styles.shutter, { borderColor: c.accent, opacity: granted ? 1 : 0.45 }]}>
          <View style={[styles.shutterInner, { backgroundColor: c.accent }]}>
            <Icon name="camera" size={26} color={c.onAccent} />
          </View>
        </Pressable>
        <Button grow label={t('scan.auto')} icon="scan" variant="secondary" onPress={() => void autoCrop()} />
      </View>
      <PageStrip pages={pages} onChange={setPages} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  finderArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  finder: { borderRadius: 22, borderWidth: 2, overflow: 'hidden' },
  guide: { position: 'absolute', top: '5%', left: '5%', right: '5%', bottom: '5%', borderWidth: 2, borderRadius: 12, borderStyle: 'dashed' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  stripScroll: { flexGrow: 0, flexShrink: 0 },
  strip: { gap: 10, paddingVertical: 4 },
  page: { width: 108, borderRadius: 14, borderWidth: 1, padding: 6, gap: 4 },
  thumb: { width: '100%', height: 72, borderRadius: 8, backgroundColor: '#FFFFFF' },
  pageLabel: { fontSize: TYPE.small, fontWeight: '700' },
  pageButtons: { flexDirection: 'row', gap: 4 },
  pageButton: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
