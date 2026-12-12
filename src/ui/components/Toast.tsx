/** @file Toast.tsx — Short message at the bottom that disappears after a few seconds. */
import React, { useEffect } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

const TOAST_MS = 3500;

/**
 * Shows the store's toast and clears it after 3.5 s.
 */
export const Toast = () => {
  const message = useApp((s) => s.toast);
  const clear = useApp((s) => s.clearToast);
  const c = useTheme();
  useEffect(() => {
    if (!message) return undefined;
    const t = setTimeout(clear, TOAST_MS);
    return () => clearTimeout(t);
  }, [message, clear]);
  if (!message) return null;
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityLiveRegion="polite">
      <Text style={[styles.toast, { backgroundColor: c.hero, color: c.onHero }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 16, right: 16, bottom: 110, alignItems: 'center' },
  toast: { fontSize: TYPE.small, fontWeight: '600', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, overflow: 'hidden' },
});
