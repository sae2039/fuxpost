/** @file TextField.tsx — Labelled text input; the label is also the accessibility label. */
import React, { useEffect, useRef, type ElementRef } from 'react';
import { ActivityIndicator, Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useRevealOnFocus } from '../keyboard';

/**
 * Input with a visible label above it.
 * @param props label, value, change handler, optional error text (red frame and text below), optional busy text (locks the field and shows a spinner with it) and further TextInput props.
 */
export const TextField = ({ label, value, onChangeText, multiline = false, error, busyLabel, onFocus, onBlur, ...rest }: { label: string; value: string; onChangeText: (v: string) => void; error?: string | null; busyLabel?: string } & Omit<TextInputProps, 'value' | 'onChangeText'>) => {
  const c = useTheme();
  const reveal = useRevealOnFocus<ElementRef<typeof View>>();
  const input = useRef<ElementRef<typeof TextInput>>(null);
  useEffect(() => { if (busyLabel) input.current?.blur(); }, [busyLabel]);
  return (
    <View ref={reveal.ref} style={styles.wrap}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <View>
      <TextInput
        ref={input}
        editable={busyLabel ? false : undefined}
        accessibilityState={busyLabel ? { busy: true } : undefined}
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
      {busyLabel ? (
        <View pointerEvents="none" style={[styles.busy, { backgroundColor: c.card }]}>
          <ActivityIndicator testID="field-busy" color={c.accent} />
          <Text style={[styles.busyText, { color: c.text }]}>{busyLabel}</Text>
        </View>
      ) : null}
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12, opacity: 0.92, alignItems: 'center', justifyContent: 'center', gap: 8 },
  busyText: { fontSize: TYPE.small, fontWeight: '700' },
  multi: { minHeight: 110, paddingTop: 10, textAlignVertical: 'top' },
});
