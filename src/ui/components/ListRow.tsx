/** @file ListRow.tsx — The one list row of the app (archive, write tab, scanners): leading icon or element, title, subtitle, chevron. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { Icon, type IconName } from '../icons/Icon';

type ListRowProps = {
  icon?: IconName;
  /** Element in place of the icon (e.g. a traffic-light dot). */
  leading?: React.ReactNode;
  title: string;
  subtitle?: string;
  /** Extra line under the subtitle. */
  detail?: string;
  onPress?: () => void;
  testID?: string;
};

/**
 * Pressable card row.
 * @param props Icon or leading element, texts, action.
 */
export const ListRow = ({ icon, leading, title, subtitle, detail, onPress, testID }: ListRowProps) => {
  const c = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} accessibilityRole="button" style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
      {leading ?? (icon ? <Icon name={icon} color={c.accentText} /> : null)}
      <View style={styles.texts}>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        {subtitle ? <Text style={[styles.small, { color: c.muted }]}>{subtitle}</Text> : null}
        {detail ? <Text style={[styles.small, { color: c.text }]}>{detail}</Text> : null}
      </View>
      {onPress ? <Icon name="chevronRight" color={c.muted} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: TYPE.body, fontWeight: '700' },
  small: { fontSize: TYPE.small },
});
