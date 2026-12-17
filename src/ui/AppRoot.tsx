/** @file AppRoot.tsx — App shell: creates the store, loads data, then shows onboarding, the lock screen or the navigator with sheets and toast. */
import { translate } from '../i18n/translate';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { NavigationContainer, createNavigationContainerRef, DefaultTheme, DarkTheme, type InitialState, type NavigationState } from '@react-navigation/native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { createAppStore } from '../state/appStore';
import { AppProvider, useApp } from '../state/AppContext';
import type { AppDeps } from '../state/appDeps';
import { retryWaiting } from '../services/processLetter';
import { RootNavigator } from './navigation/RootNavigator';
import { RootNavigationProvider, type RootNavigationRef } from './navigation/rootNavigation';
import type { RootStackParamList } from './navigation/types';
import { AuthScreen } from './screens/AuthScreen';
import { SetupAssistant } from './screens/SetupAssistant';
import { LockScreen } from './screens/LockScreen';
import { SheetHost } from './sheets/SheetHost';
import { Toast } from './components/Toast';
import { ProgressDialog } from './components/ProgressDialog';
import { useTheme } from './theme/useTheme';

/** How often the app checks the idle time while it is in the foreground. */
const IDLE_CHECK_MS = 15_000;

/** Safe-area values used when the device does not report any (tests, first frame). */
const FALLBACK_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/**
 * Builds the first navigation state: the letter card above the tabs, or the scan page after the setup.
 * @param letterId Letter to open, or null. @param scan Open the scan page.
 */
const startState = (letterId: string | null, scan: boolean): InitialState | undefined => {
  if (letterId) return { index: 1, routes: [{ name: 'Tabs' }, { name: 'Letter', params: { letterId } }] };
  return scan ? { index: 1, routes: [{ name: 'Tabs' }, { name: 'Scan' }] } : undefined;
};

/**
 * The page before the app itself: recovery key, sign-in, local restore or setup; null when the app can start.
 */
const useEntryScreen = (): React.ReactElement | null => {
  const signedIn = useApp((s) => s.settings.signedIn);
  const onboardingDone = useApp((s) => s.settings.onboardingDone);
  if (!signedIn) return <AuthScreen />;
  return onboardingDone ? null : <SetupAssistant />;
};

/**
 * Chooses what to show: nothing while loading, the entry pages, the lock screen or the app.
 * @param props Navigation reference.
 */
const Gate = ({ navRef }: { navRef: RootNavigationRef }) => {
  const ready = useApp((s) => s.ready);
  const startOnScan = useApp((s) => s.startOnScan);
  const locked = useApp((s) => s.locked);
  const startLetterId = useApp((s) => s.startLetterId);
  const c = useTheme();
  const isDark = useApp((s) => s.settings.theme === 'dark');
  const navState = useRef<NavigationState | undefined>(undefined);
  const entry = useEntryScreen();

  if (!ready) return <View style={{ flex: 1, backgroundColor: c.bg }} />;
  if (entry) {
    navState.current = undefined;
    return entry;
  }
  if (locked) return <LockScreen />;
  const base = isDark ? DarkTheme : DefaultTheme;
  return (
    <RootNavigationProvider value={navRef}>
      <NavigationContainer
        ref={navRef}
        theme={{ ...base, colors: { ...base.colors, background: c.bg, card: c.card, text: c.text, border: c.border, primary: c.accent } }}
        initialState={navState.current ?? startState(startLetterId, startOnScan)}
        onStateChange={(s) => { navState.current = s; }}
      >
        <RootNavigator />
        <SheetHost />
        <Toast />
      </NavigationContainer>
    </RootNavigationProvider>
  );
};

/**
 * Root component; gets real dependencies in App.tsx and fakes in tests.
 * @param props deps; backupDelayMs only for tests.
 */
export const AppRoot = ({ deps, backupDelayMs }: { deps: AppDeps; backupDelayMs?: number }) => {
  const [store] = useState(() => createAppStore(deps, { backupDelayMs }));
  const [navRef] = useState(() => createNavigationContainerRef<RootStackParamList>());

  useEffect(() => { void store.getState().load(); }, [store]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => store.getState().handleAppState(s));
    return () => sub.remove();
  }, [store]);
  useEffect(() => {
    const timer = setInterval(() => store.getState().checkIdleLock(), IDLE_CHECK_MS);
    return () => clearInterval(timer);
  }, [store]);
  useEffect(() => deps.network.onOnline(() => {
    void store.getState().run((d) => retryWaiting({ ...d, confirmSend: store.getState().confirmSend }), (n) => (n === 0 ? null : n === 1 ? translate(store.getState().language(), 'toast.queuedExplainedOne') : translate(store.getState().language(), 'toast.queuedExplainedMany', { n })));
    if (store.getState().settings.backup.enabled) void store.getState().backupNow(true);
  }), [deps, store]);

  return (
    <AppProvider store={store} deps={deps}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics ?? FALLBACK_METRICS}>
        <View style={{ flex: 1 }} onStartShouldSetResponderCapture={() => { store.getState().touch(); return false; }}>
          <Gate navRef={navRef} />
          <ProgressDialog />
        </View>
      </SafeAreaProvider>
    </AppProvider>
  );
};
