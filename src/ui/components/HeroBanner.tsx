/** @file HeroBanner.tsx — The big top of the tab pages: dark gradient panel, large Fuxi as backdrop, title on top; scrolls away with the page. */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fuxi } from '../icons/Fuxi';
import type { FuxiMood } from '../icons/fuxiArt';
import { TYPE } from '../theme/tokens';

/** Height of the visible panel below the status bar. */
const PANEL = 176;
/** How far the first content card slides up over the panel. */
export const BANNER_OVERLAP = 30;

/**
 * Big page top with the title and a large Fuxi as part of the background.
 * @param props Title and Fuxi pose.
 */
export const HeroBanner = ({ title, fuxi }: { title: string; fuxi: FuxiMood }) => {
  const insets = useSafeAreaInsets();
  const height = PANEL + insets.top;
  return (
    <View testID="screen-header" style={[styles.panel, { height, marginBottom: -BANNER_OVERLAP }]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="banner" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#2A3A66" />
            <Stop offset="1" stopColor="#111A30" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#banner)" />
      </Svg>
      <View pointerEvents="none" style={[styles.glow, { top: insets.top - 20 }]} />
      <View pointerEvents="none" style={[styles.ring, styles.ringBig, { top: insets.top - 70 }]} />
      <View pointerEvents="none" style={[styles.ring, styles.ringSmall, { top: insets.top + 40 }]} />
      <View pointerEvents="none" style={[styles.fox, { top: insets.top - 6 }]}>
        <Fuxi mood={fuxi} size={236} />
      </View>
      <View style={[styles.titleBox, { paddingBottom: BANNER_OVERLAP + 16 }]}>
        <View style={styles.accent} />
        <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>{title}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: { marginHorizontal: -16, marginTop: -16, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden', justifyContent: 'flex-end' },
  glow: { position: 'absolute', end: -30, width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(242,107,29,0.28)' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(90,209,255,0.22)' },
  ringBig: { end: -90, width: 300, height: 300, borderRadius: 150 },
  ringSmall: { end: 120, width: 90, height: 90, borderRadius: 45, borderColor: 'rgba(255,255,255,0.12)' },
  fox: { position: 'absolute', end: -22 },
  titleBox: { paddingHorizontal: 20, gap: 8, alignItems: 'flex-start' },
  accent: { width: 34, height: 4, borderRadius: 2, backgroundColor: '#F26B1D' },
  title: { color: '#FFFFFF', fontSize: TYPE.title + 4, fontWeight: '800', letterSpacing: 0.3, maxWidth: '62%' },
});
