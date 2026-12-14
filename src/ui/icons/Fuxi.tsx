/** @file Fuxi.tsx — The mascot Fuxi, a sleek fox working as a postman, in five drawings: hero (brings a letter), reading (glasses), guard (all done, tick), sad (something failed), wave (greeting). */
import React from 'react';
import { SvgXml } from 'react-native-svg';
import { fuxiSvg, FUXI_LABEL, type FuxiLook, type FuxiMood } from './fuxiArt';

export { FOX_ORANGE, FOX_NAVY } from './fuxiArt';

/**
 * Draws Fuxi.
 * @param props mood, look (plain by default) and size in points.
 */
export const Fuxi = ({ mood, look = 'pure', size = 64 }: { mood: FuxiMood; look?: FuxiLook; size?: number }) => (
  <SvgXml xml={fuxiSvg(mood, look)} width={size} height={size} accessibilityLabel={FUXI_LABEL[mood]} accessibilityRole="image" />
);
