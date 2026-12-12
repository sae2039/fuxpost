/** @file types.ts — Typed route lists of the root stack and the bottom tabs. */
import type { NavigatorScreenParams } from '@react-navigation/native';

/** The four tabs of the bottom bar (spec Kap. 4). */
export type TabParamList = { Home: undefined; Archive: undefined; Write: undefined; Profile: undefined };

/** Screens above the tabs; the letter card hides the tab bar. */
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Letter: { letterId: string; askFolder?: boolean; learnedFolder?: string | null; advertising?: boolean };
  Processing: { imagePaths: string[]; source: string };
};
