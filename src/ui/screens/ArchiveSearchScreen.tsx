/** @file ArchiveSearchScreen.tsx — Shown while a backup is restored: a calm fox, a spinner and the current step in words. */
import React from 'react';
import { ActivityIndicator, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppContext';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useDirection, useT } from '../i18n';

/**
 * Waiting page of the restore: still fox, spinner and one status line ("Dateien werden wiederhergestellt …", then "Datenbank …").
 */
export const ArchiveSearchScreen = () => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const direction = useDirection();
  const stage = useApp((s) => s.restoreStage);
  const text = stage === 'files' ? t('restore.stageFiles') : stage === 'database' ? t('restore.stageDatabase') : t('restore.stageIdle');
  return (
    <View testID="screen-archive-search" accessibilityLiveRegion="polite" style={[styles.page, { backgroundColor: c.bg, paddingTop: insets.top, direction }]}>
      <Fuxi mood="archive" size={168} />
      <ActivityIndicator testID="restore-spinner" size="large" color={c.accent} />
      <Text style={[styles.text, { color: c.text }]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 28 },
  text: { fontSize: TYPE.title, fontWeight: '800', textAlign: 'center' },
});
