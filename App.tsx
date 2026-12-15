/** @file App.tsx — Entry component: first the lock (PIN or biometrics gives the data key), then the encrypted database opens and the app shell starts. */
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { createStore } from 'zustand';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { createDependencies } from './src/state/dependencies';
import type { AppDeps } from './src/state/appDeps';
import type { AppStore } from './src/state/appStore';
import { AppProvider } from './src/state/AppContext';
import { DEFAULT_SETTINGS } from './src/data/letterRepository';
import { expoBioKey, expoBiometrics, expoCrypto, expoDataKeyStore, expoLegacyDbKey, systemClock } from './src/platform/expo/device';
import { AppRoot } from './src/ui/AppRoot';
import { StartLock } from './src/ui/screens/StartLock';

const lockDeps = { crypto: expoCrypto, dataKeyStore: expoDataKeyStore, clock: systemClock };

/** What the lock page needs to know before any database is open. */
type StartInfo = { hasKeys: boolean; legacyKey: Uint8Array | null; biometric: boolean };

/**
 * Minimal store and dependencies so the lock page can use theme and texts before the database is open.
 */
const preStartContext = () => {
  const store = createStore(() => ({ settings: DEFAULT_SETTINGS })) as unknown as AppStore;
  const deps = { locale: Intl.DateTimeFormat().resolvedOptions().locale } as unknown as AppDeps;
  return { store, deps };
};

/**
 * Asks for the PIN first, then loads the real dependencies and renders the app; shows a message if the database cannot be opened.
 */
export default function App() {
  const [deps, setDeps] = useState<AppDeps | null>(null);
  const [info, setInfo] = useState<StartInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [context] = useState(preStartContext);

  useEffect(() => {
    void (async () => {
      const hasKeys = Boolean(await expoDataKeyStore.get());
      const legacyKey = hasKeys ? null : await expoLegacyDbKey.peek();
      const biometric = hasKeys && (await expoBiometrics.isAvailable()) && Boolean(await expoBioKey.exists());
      setInfo({ hasKeys, legacyKey, biometric });
    })().catch(() => setFailed(true));
  }, []);

  /** Opens the database with the data key; the old key of a version without PIN is removed and a biometric copy is stored. */
  const open = (dataKey: Uint8Array) => {
    createDependencies(dataKey)
      .then(async (d) => {
        await expoLegacyDbKey.clear();
        if (await expoBiometrics.isAvailable()) await expoBioKey.set(dataKey).catch(() => undefined);
        setDeps(d);
      })
      .catch(() => setFailed(true));
  };

  if (failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#FFF7EF' }}>
        <Text style={{ fontSize: 16, color: '#1F2A44', textAlign: 'center' }}>Der sichere Speicher konnte nicht geöffnet werden. Bitte starte Fuxpost neu.</Text>
      </View>
    );
  }
  if (deps) {
    return (
      <>
        <StatusBar style="auto" />
        <AppRoot deps={deps} preUnlocked />
      </>
    );
  }
  if (!info) return <View style={{ flex: 1, backgroundColor: '#FFF7EF' }} />;
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppProvider store={context.store} deps={context.deps}>
        <StartLock deps={lockDeps} legacyKey={info.legacyKey} hasKeys={info.hasKeys} biometricKey={info.biometric ? expoBioKey.get : null} onOpen={open} />
      </AppProvider>
    </SafeAreaProvider>
  );
}
