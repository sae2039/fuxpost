/** @file Fuxi.tsx — The mascot Fuxi (a friendly fox) in its states: hero (holds a letter), reading (glasses), guard (all done, tick), sad (something failed). */
import React from 'react';
import Svg, { Path, Circle, Ellipse, Rect, G } from 'react-native-svg';

/** Visible state of Fuxi. */
export type FuxiMood = 'hero' | 'reading' | 'guard' | 'sad';

export const FOX_ORANGE = '#F26B1D';
export const FOX_NAVY = '#1F2A44';
const FOX_PINK = '#FF9E80';
const CREAM = '#FFF4EA';

const HEAD = 'M 24 78 C 24 48, 50 34, 80 34 C 110 34, 136 48, 136 78 C 136 104, 112 128, 80 134 C 48 128, 24 104, 24 78 Z';
const MUZZLE = 'M 24 82 C 40 76, 62 86, 80 100 C 98 86, 120 76, 136 82 C 132 106, 108 128, 80 134 C 52 128, 28 106, 24 82 Z';
const EAR_LEFT = 'M 27 72 C 24 50, 28 28, 34 14 C 46 18, 60 30, 68 44 Z';
const EAR_RIGHT = 'M 133 72 C 136 50, 132 28, 126 14 C 114 18, 100 30, 92 44 Z';
const EAR_INNER_LEFT = 'M 36 54 C 35 42, 37 32, 40 26 C 47 29, 54 35, 58 43 Z';
const EAR_INNER_RIGHT = 'M 124 54 C 125 42, 123 32, 120 26 C 113 29, 106 35, 102 43 Z';

const LABEL: Record<FuxiMood, string> = {
  hero: 'Fuxi hält deinen Brief im Blick',
  reading: 'Fuxi liest deinen Brief',
  guard: 'Fuxi hält Wache',
  sad: 'Fuxi ist traurig',
};

/**
 * The eyes of a mood.
 * @param props mood.
 */
const Eyes = ({ mood }: { mood: FuxiMood }) => {
  if (mood === 'guard') {
    return (
      <>
        <Path d="M 46 78 Q 56 66 66 78" fill="none" stroke={FOX_NAVY} strokeWidth={4.5} strokeLinecap="round" />
        <Path d="M 94 78 Q 104 66 114 78" fill="none" stroke={FOX_NAVY} strokeWidth={4.5} strokeLinecap="round" />
      </>
    );
  }
  return (
    <>
      <Circle cx={56} cy={76} r={8.5} fill={FOX_NAVY} />
      <Circle cx={59} cy={73} r={3} fill="#FFFFFF" />
      <Circle cx={104} cy={76} r={8.5} fill={FOX_NAVY} />
      <Circle cx={107} cy={73} r={3} fill="#FFFFFF" />
    </>
  );
};

/**
 * Face details that depend on the mood: glasses, brows, tear.
 * @param props mood.
 */
const MoodDetails = ({ mood }: { mood: FuxiMood }) => {
  if (mood === 'reading') {
    return (
      <>
        <Circle cx={56} cy={76} r={14} fill="none" stroke={FOX_NAVY} strokeWidth={3} />
        <Circle cx={104} cy={76} r={14} fill="none" stroke={FOX_NAVY} strokeWidth={3} />
        <Path d="M 70 74 Q 80 70 90 74" fill="none" stroke={FOX_NAVY} strokeWidth={3} />
      </>
    );
  }
  if (mood === 'sad') {
    return (
      <>
        <Path d="M 44 62 L 66 68" fill="none" stroke={FOX_NAVY} strokeWidth={3.6} strokeLinecap="round" />
        <Path d="M 116 62 L 94 68" fill="none" stroke={FOX_NAVY} strokeWidth={3.6} strokeLinecap="round" />
        <Path d="M 64 88 C 61 94, 61 98, 64 100 C 67 98, 67 94, 64 88 Z" fill="#7CC4F0" />
      </>
    );
  }
  return null;
};

/**
 * The head of Fuxi on a 160 × 160 grid (also used by the family drawing).
 * @param props mood.
 */
export const FoxHead = ({ mood }: { mood: FuxiMood }) => (
  <G>
    <Path d={EAR_LEFT} fill={FOX_ORANGE} />
    <Path d={EAR_RIGHT} fill={FOX_ORANGE} />
    <Path d={EAR_INNER_LEFT} fill={FOX_NAVY} />
    <Path d={EAR_INNER_RIGHT} fill={FOX_NAVY} />
    <Path d={HEAD} fill={FOX_ORANGE} />
    <Path d={MUZZLE} fill="#FFFFFF" />
    <Ellipse cx={40} cy={98} rx={9} ry={6} fill={FOX_PINK} opacity={0.55} />
    <Ellipse cx={120} cy={98} rx={9} ry={6} fill={FOX_PINK} opacity={0.55} />
    <Eyes mood={mood} />
    <MoodDetails mood={mood} />
    <Ellipse cx={80} cy={103} rx={6.5} ry={4.8} fill={FOX_NAVY} />
    <Path d={mood === 'sad' ? 'M 69 119 Q 80 110 91 119' : 'M 69 111 Q 80 121 91 111'} fill="none" stroke={FOX_NAVY} strokeWidth={3.2} strokeLinecap="round" />
  </G>
);

/**
 * An envelope.
 * @param props position and size.
 */
export const Envelope = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => (
  <G>
    <Rect x={x} y={y} width={w} height={h} rx={h / 6} fill={CREAM} stroke={FOX_NAVY} strokeWidth={2.5} />
    <Path d={`M ${x + 4} ${y + h * 0.22} L ${x + w / 2} ${y + h * 0.62} L ${x + w - 4} ${y + h * 0.22}`} fill="none" stroke={FOX_ORANGE} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" />
  </G>
);

/**
 * Draws Fuxi.
 * @param props mood and size in points.
 */
export const Fuxi = ({ mood, size = 64 }: { mood: FuxiMood; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 160 160" accessibilityLabel={LABEL[mood]} accessibilityRole="image">
    <FoxHead mood={mood} />
    {mood === 'hero' && (
      <G rotation={-9} origin="125, 128">
        <Envelope x={98} y={110} w={52} h={36} />
      </G>
    )}
    {mood === 'guard' && (
      <>
        <Circle cx={126} cy={126} r={24} fill="#2BB673" stroke="#FFFFFF" strokeWidth={4} />
        <Path d="M 116 126 l 7 7 l 14 -14" fill="none" stroke="#FFFFFF" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />
      </>
    )}
  </Svg>
);
