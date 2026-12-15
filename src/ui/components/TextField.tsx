/** @file TextField.tsx — Labelled text input; the label is also the accessibility label. */
import React, { type ElementRef } from 'react';
import { Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useRevealOnFocus } from '../keyboard';

/**
 * Input with a visible label above it.
 * @param props label, value, change handler, optional error text (red frame and text below) and further TextInput props.
 */
export const TextField = ({ label, value, onChangeText, multiline = false, error, onFocus, onBlur, ...rest }: { label: string; value: string; onChangeText: (v: string) => void; error?: string | null } & Omit<TextInputProps, 'value' | 'onChangeText'>) => {
  const c = useTheme();
  const reveal = useRevealOnFocus<ElementRef<typeof View>>();
  return (
    <View ref={reveal.ref} style={styles.wrap}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        accessibilityHint={error ?? undefined}
        multiline={multiline}
        placeholderTextColor={c.muted}
        scrollEnabled={multiline && reveal.maxHeight !== undefined ? true : undefined}
        onFocus={(e) => { reveal.onFocus(); onFocus?.(e); }}
        onBlur={(e) => { reveal.onBlur(); onBlur?.(e); }}
        style={[styles.input, multiline ? styles.multi : null, multiline && reveal.maxHeight !== undefined ? { maxHeight: reveal.maxHeight } : null, { color: c.text, borderColor: error ? c.traffic.red.fg : c.border, backgroundColor: c.card }]}
        {...rest}
      />
      {error ? <Text accessibilityLiveRegion="polite" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
  multi: { minHeight: 110, paddingTop: 10, textAlignVertical: 'top' },
});
