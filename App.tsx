/** @file App.tsx — Entry component: opens the encrypted database with the key from the secure store, then starts the app shell. */
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { createDependencies } from './src/state/dependencies';
import type { AppDeps } from './src/state/appDeps';
import { AppRoot } from './src/ui/AppRoot';

/**
 * Loads the real dependencies once and renders the app; shows a message if the database cannot be opened.
 */
export default function App() {
  const [deps, setDeps] = useState<AppDeps | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    createDependencies().then(setDeps).catch(() => setFailed(true));
  }, []);

  if (failed) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#FFF7EF' }}>
        <Text style={{ fontSize: 16, color: '#1F2A44', textAlign: 'center' }}>Der sichere Speicher konnte nicht geöffnet werden. Bitte starte Fuxpost neu.</Text>
      </View>
    );
  }
  if (!deps) return <View style={{ flex: 1, backgroundColor: '#FFF7EF' }} />;
  return (
    <>
      <StatusBar style="auto" />
      <AppRoot deps={deps} />
    </>
  );
}
