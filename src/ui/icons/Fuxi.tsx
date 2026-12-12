/** @file Fuxi.tsx — The mascot Fuxi in its functional states: hero (watching), reading, guard (all done) (spec Kap. 3). */
import React from 'react';
import Svg, { Path, Circle, Rect, G } from 'react-native-svg';

/** Visible state of Fuxi. */
export type FuxiMood = 'hero' | 'reading' | 'guard';

const HEAD = 'M 26 66 C 22 44, 28 20, 36 14 C 44 14, 58 28, 65 40 C 74 37, 86 37, 95 40 C 102 28, 116 14, 124 14 C 132 20, 138 44, 134 66 C 142 84, 130 106, 88 132 C 83 135, 77 135, 72 132 C 30 106, 18 84, 26 66 Z';
const MASK = 'M 80 78 C 72 66, 48 64, 27 75 C 26 93, 44 113, 73 131 C 77 134, 83 134, 87 131 C 116 113, 134 93, 133 75 C 112 64, 88 66, 80 78 Z';
const NOSE = 'M 73 118 Q 80 115 87 118 Q 85 126 80 127 Q 75 126 73 118 Z';

const LABEL: Record<FuxiMood, string> = {
  hero: 'Fuxi hält deinen Brief im Blick',
  reading: 'Fuxi liest deinen Brief',
  guard: 'Fuxi hält Wache',
};

/**
 * Draws Fuxi.
 * @param props mood and size in points.
 */
export const Fuxi = ({ mood, size = 64 }: { mood: FuxiMood; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 160 160" accessibilityLabel={LABEL[mood]} accessibilityRole="image">
    <Path d={HEAD} fill="#F26B1D" />
    <Path d="M 36 14 C 31 19, 27 28, 26 39 L 47 27 Z" fill="#1F2A44" />
    <Path d="M 124 14 C 129 19, 133 28, 134 39 L 113 27 Z" fill="#1F2A44" />
    <Path d={MASK} fill="#FFFFFF" />
    {mood === 'guard' ? (
      <>
        <Path d="M 48 61 Q 56 52 64 61" fill="none" stroke="#1F2A44" strokeWidth={4.2} strokeLinecap="round" />
        <Path d="M 96 61 Q 104 52 112 61" fill="none" stroke="#1F2A44" strokeWidth={4.2} strokeLinecap="round" />
      </>
    ) : (
      <>
        <Circle cx={56} cy={59} r={6} fill="#1F2A44" />
        <Circle cx={58} cy={57} r={2} fill="#FFFFFF" />
        <Circle cx={104} cy={59} r={6} fill="#1F2A44" />
        <Circle cx={106} cy={57} r={2} fill="#FFFFFF" />
      </>
    )}
    {mood === 'reading' && (
      <>
        <Circle cx={56} cy={59} r={11} fill="none" stroke="#1F2A44" strokeWidth={3} />
        <Circle cx={104} cy={59} r={11} fill="none" stroke="#1F2A44" strokeWidth={3} />
        <Path d="M 67 59 Q 80 55 93 59" fill="none" stroke="#1F2A44" strokeWidth={3} />
      </>
    )}
    <Path d={NOSE} fill="#1F2A44" />
    {mood === 'hero' && (
      <G rotation={-9} origin="125, 120">
        <Rect x={98} y={102} width={52} height={36} rx={8} fill="#FFF4EA" stroke="#1F2A44" strokeWidth={2.5} />
        <Path d="M 103 108 L 124 122 L 145 108" fill="none" stroke="#F26B1D" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    )}
    {mood === 'guard' && (
      <>
        <Circle cx={126} cy={122} r={24} fill="#2BB673" stroke="#FFFFFF" strokeWidth={4} />
        <Path d="M 116 122 l 7 7 l 14 -14" fill="none" stroke="#FFFFFF" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      </>
    )}
  </Svg>
);
