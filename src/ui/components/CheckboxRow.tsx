/** @file CheckboxRow.tsx — Large tappable checkbox with a text, used for consents and confirmations. */
import React from 'react';
import { Pressable, View, StyleSheet } from 'react-native';
import { BodyText } from './Screen';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';

/**
 * Checkbox row.
 * @param props checked, onChange, the text and an accessibility label.
 */
export const CheckboxRow = ({ checked, onChange, text, label }: { checked: boolean; onChange: (v: boolean) => void; text: string; label: string }) => {
  const c = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={() => onChange(!checked)} style={styles.row}>
      <View style={[styles.box, { borderColor: c.accent, backgroundColor: checked ? c.accent : 'transparent' }]}>
        {checked ? <Icon name="check" size={18} color={c.onAccent} strokeWidth={3} /> : null}
      </View>
      <View style={styles.text}><BodyText>{text}</BodyText></View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  text: { flex: 1 },
  box: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
