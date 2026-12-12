/** @file TextField.tsx — Labelled text input; the label is also the accessibility label. */
import React from 'react';
import { Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Input with a visible label above it.
 * @param props label, value, change handler and further TextInput props.
 */
export const TextField = ({ label, value, onChangeText, multiline = false, ...rest }: { label: string; value: string; onChangeText: (v: string) => void } & Omit<TextInputProps, 'value' | 'onChangeText'>) => {
  const c = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        multiline={multiline}
        placeholderTextColor={c.muted}
        style={[styles.input, multiline ? styles.multi : null, { color: c.text, borderColor: c.border, backgroundColor: c.card }]}
        {...rest}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
  multi: { minHeight: 110, paddingTop: 10, textAlignVertical: 'top' },
});
