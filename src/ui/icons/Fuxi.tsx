/** @file Fuxi.tsx — The mascot Fuxi, a sleek fox working as a postman, in five drawings: hero (brings a letter), reading (glasses), guard (all done, tick), sad (something failed), wave (greeting). */
import React from 'react';
import { SvgXml } from 'react-native-svg';
import { fuxiSvg, FUXI_LABEL_KEY, type FuxiLook, type FuxiMood } from './fuxiArt';
import { useT } from '../i18n';

/**
 * Draws Fuxi.
 * @param props mood, look (plain by default) and size in points.
 */
export const Fuxi = ({ mood, look = 'pure', size = 64 }: { mood: FuxiMood; look?: FuxiLook; size?: number }) => {
  const label = useT()(FUXI_LABEL_KEY[mood]);
  return <SvgXml xml={fuxiSvg(mood, look, label)} width={size} height={size} testID={`fuxi-${mood}`} accessibilityLabel={label} accessibilityRole="image" />;
};
