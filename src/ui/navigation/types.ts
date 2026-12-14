/** @file types.ts — Typed route lists of the root stack and the bottom tabs. */
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { NewTemplate } from '../../domain/templates';
import type { DraftSource } from '../draftSource';

/** The four tabs of the bottom bar (spec Kap. 4). */
export type TabParamList = { Home: undefined; Archive: undefined; Write: undefined; Profile: undefined };

/** Screens above the tabs; they hide the tab bar. */
export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Letter: { letterId: string; askFolder?: boolean; learnedFolder?: string | null; advertising?: boolean };
  Scan: undefined;
  Processing: { imagePaths: string[]; source: string };
  Reply: { letterId: string };
  NewLetter: { template?: NewTemplate };
  Editor: { source: DraftSource };
  Sent: { sentId: string };
  SentLetter: { sentId: string };
  AiConnect: undefined;
  FuxiGallery: undefined;
};
