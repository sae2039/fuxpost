/** @file useTheme.ts — Hook that returns the colours of the chosen design (light/dark). */
import { useApp } from '../../state/AppContext';
import { LIGHT, DARK, type ThemeColors } from './tokens';

/**
 * Returns the active colour tokens.
 */
export const useTheme = (): ThemeColors => (useApp((s) => s.settings.theme) === 'dark' ? DARK : LIGHT);
