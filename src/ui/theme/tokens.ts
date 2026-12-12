/** @file tokens.ts — Semantic colour tokens for light and dark mode, traffic-light colours and type scale (spec Kap. 3). */
import type { TrafficLight } from '../../domain/types';

/** Colours used by every screen. */
export type ThemeColors = {
  accent: string;
  onAccent: string;
  accentText: string;
  bg: string;
  card: string;
  text: string;
  muted: string;
  hero: string;
  onHero: string;
  tint: string;
  tintText: string;
  border: string;
  traffic: Record<TrafficLight, { dot: string; bg: string; fg: string }>;
};

/** Light mode (cream). */
export const LIGHT: ThemeColors = {
  accent: '#F26B1D',
  onAccent: '#1F2A44',
  accentText: '#B8400B',
  bg: '#FFF7EF',
  card: '#FFFFFF',
  text: '#1F2A44',
  muted: '#5B6475',
  hero: '#1F2A44',
  onHero: '#FFF7EF',
  tint: '#FFE6D5',
  tintText: '#8F3108',
  border: '#EFE3D6',
  traffic: {
    red: { dot: '#E5484D', bg: '#FDE8E8', fg: '#B42318' },
    yellow: { dot: '#F5A524', bg: '#FEF3C7', fg: '#8A4B00' },
    green: { dot: '#2BB673', bg: '#DCF5E7', fg: '#146C43' },
  },
};

/** Dark mode (deep night). */
export const DARK: ThemeColors = {
  accent: '#F26B1D',
  onAccent: '#1F2A44',
  accentText: '#FF9A5C',
  bg: '#10141F',
  card: '#1A2132',
  text: '#F4EFE8',
  muted: '#A9B2C3',
  hero: '#2B1D14',
  onHero: '#F4EFE8',
  tint: '#3A2417',
  tintText: '#FFB385',
  border: '#2A3348',
  traffic: {
    red: { dot: '#E5484D', bg: '#3B1A1C', fg: '#FF8A8F' },
    yellow: { dot: '#F5A524', bg: '#3A2C0E', fg: '#F5C451' },
    green: { dot: '#2BB673', bg: '#12321F', fg: '#6EDBA3' },
  },
};

/** Font sizes (never below 12). */
export const TYPE = { title: 28, section: 18, body: 16, small: 14, meta: 12.5 };

/** Spacing scale. */
export const SPACE = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };

/** Minimum touch target. */
export const MIN_TOUCH = 44;
