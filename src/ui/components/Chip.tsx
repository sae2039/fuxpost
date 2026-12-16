/** @file Chip.tsx — Selectable pill used for filters, folders, receipt shortcuts and quick reminders. */
import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { Icon, type IconName } from '../icons/Icon';
import { MIN_TOUCH, TYPE } from '../theme/tokens';

/**
 * Pill button that can be selected.
 * @param props Label, selected state, action, optional icon and accessibility label.
 */
export const Chip = ({ label, selected = false, onPress, icon, accessibilityLabel, testID, disabled = false }: {
  label: string; selected?: boolean; onPress: () => void; icon?: IconName; accessibilityLabel?: string; testID?: string; disabled?: boolean;
}) => {
  const c = useTheme();
  const fg = selected ? c.onAccent : c.text;
  return (
    <Pressable
      testID={testID}
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      style={[styles.chip, disabled ? styles.off : null, { backgroundColor: selected ? c.accent : c.card, borderColor: selected ? c.accent : c.border }]}
    >
      {icon ? <Icon name={icon} size={18} color={fg} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  chip: { minHeight: MIN_TOUCH - 4, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: TYPE.small, fontWeight: '600' },
  off: { opacity: 0.5 },
});
