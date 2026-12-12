/** @file ProfileScreen.tsx — "Profil" tab: design switch; profile data, signature and privacy switches follow in task 5 (spec F1). */
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen } from '../components/Screen';
import { SwitchRow } from '../components/Switch';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Profile tab.
 */
export const ProfileScreen = () => {
  const c = useTheme();
  const isDark = useApp((s) => s.settings.theme === 'dark');
  const updateSettings = useApp((s) => s.updateSettings);
  return (
    <Screen testID="screen-profile">
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Profil</Text>
      <SwitchRow label="Dunkler Modus"value={isDark} onChange={(v) => void updateSettings({ theme: v ? 'dark' : 'light' })} />
    </Screen>
  );
};

const styles = StyleSheet.create({ title: { fontSize: TYPE.title, fontWeight: '800' } });
