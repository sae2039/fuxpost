/** @file Switch.tsx — Settings and reminder row with label, optional second line and an on/off switch. */
import React from 'react';
import { Switch, Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Row with a switch; the label is the switch's accessibility label.
 * @param props Label, second line, value, change handler, disabled.
 */
export const SwitchRow = ({ label, detail, value, onChange, disabled = false }: {
  label: string; detail?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) => {
  const c = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
      <View style={styles.texts}>
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
        {detail ? <Text style={[styles.detail, { color: c.muted }]}>{detail}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={label}
        trackColor={{ true: c.accent, false: c.border }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, padding: 14, gap: 12 },
  texts: { flex: 1, gap: 2 },
  label: { fontSize: TYPE.body, fontWeight: '600' },
  detail: { fontSize: TYPE.small },
});
