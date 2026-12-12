/** @file FuxiFamily.tsx — Fuxi with the baby fox who delivers a letter (hero drawing for onboarding, empty states and the app icon). */
import React from 'react';
import Svg, { Circle, Path, G, Rect } from 'react-native-svg';
import { Envelope, FoxHead, FOX_NAVY, FOX_ORANGE } from './Fuxi';

/**
 * The baby fox: small head with a postman's cap, bag and the letter in front.
 * @param props none.
 */
const BabyFox = () => (
  <G>
    <Path d="M 36 136 C 42 120, 118 120, 124 136 L 130 172 L 30 172 Z" fill={FOX_NAVY} />
    <Path d="M 40 134 L 120 134" stroke={FOX_ORANGE} strokeWidth={5} strokeLinecap="round" />
    <FoxHead mood="hero" />
    <Path d="M 38 52 C 38 28, 58 19, 80 19 C 102 19, 122 28, 122 52 Z" fill={FOX_NAVY} />
    <Rect x={38} y={43} width={84} height={9} fill={FOX_ORANGE} />
    <Path d="M 34 52 Q 80 64 126 52 L 126 57 Q 80 69 34 57 Z" fill={FOX_NAVY} />
    <Circle cx={80} cy={32} r={7} fill={FOX_ORANGE} />
    <Circle cx={80} cy={32} r={3} fill="#FFFFFF" />
    <Envelope x={44} y={136} w={72} h={40} />
  </G>
);

/**
 * Draws Fuxi (left) with the baby fox (right, with letter).
 * @param props size = width in points.
 */
export const FuxiFamily = ({ size = 160 }: { size?: number }) => (
  <Svg width={size} height={size * 0.8} viewBox="0 0 200 160" accessibilityLabel="Fuxi und sein Baby bringen einen Brief" accessibilityRole="image">
    <G transform="translate(-6 6) scale(0.86)">
      <FoxHead mood="hero" />
    </G>
    <G transform="translate(104 52) scale(0.58)">
      <BabyFox />
    </G>
  </Svg>
);
