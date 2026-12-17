/** @file ProgressDialog.tsx — Modal dialog with a bar and the percent of a running backup, restore or export; it cannot be closed and sits above every page (spec S3). */
import React from 'react';
import { Modal, Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useDirection, useT } from '../i18n';

/**
 * The progress dialog; nothing is shown while no action runs.
 */
export const ProgressDialog = () => {
  const c = useTheme();
  const t = useT();
  const direction = useDirection();
  const progress = useApp((s) => s.progress);
  if (!progress) return null;
  const percent = Math.max(0, Math.min(100, Math.round(progress.percent)));
  return (
    <Modal transparent visible animationType="fade" onRequestClose={() => undefined}>
      <View testID="progress-dialog" style={[styles.backdrop, { direction }]}>
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t(progress.title)}</Text>
          <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: percent }} style={[styles.track, { backgroundColor: c.border }]}>
            <View style={[styles.fill, { backgroundColor: c.accent, width: `${percent}%` }]} />
          </View>
          <Text testID="progress-percent" style={[styles.percent, { color: c.text }]}>{`${percent} %`}</Text>
          {progress.page !== undefined && progress.pages ? <Text style={[styles.detail, { color: c.muted }]}>{t('progress.page', { page: progress.page, pages: progress.pages })}</Text> : null}
          <Text style={[styles.detail, { color: c.muted }]}>{t('progress.keepOpen')}</Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.45)', padding: 24 },
  card: { width: '100%', maxWidth: 420, borderRadius: 20, borderWidth: 1, padding: 24, gap: 12 },
  title: { fontSize: TYPE.title, fontWeight: '800' },
  track: { height: 12, borderRadius: 6, overflow: 'hidden' },
  fill: { height: 12, borderRadius: 6 },
  percent: { fontSize: TYPE.title, fontWeight: '800', textAlign: 'center' },
  detail: { fontSize: TYPE.body, textAlign: 'center' },
});
