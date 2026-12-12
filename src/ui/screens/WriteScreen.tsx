/** @file WriteScreen.tsx — "Schreiben" tab: entry to new letters and replies; filled with templates and editor in task 5 (spec S7). */
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { Screen, BodyText } from '../components/Screen';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Write tab.
 */
export const WriteScreen = () => {
  const c = useTheme();
  return (
    <Screen testID="screen-write">
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Schreiben</Text>
      <BodyText muted>Antworten und neue Briefe schreibst du hier.</BodyText>
    </Screen>
  );
};

const styles = StyleSheet.create({ title: { fontSize: TYPE.title, fontWeight: '800' } });
