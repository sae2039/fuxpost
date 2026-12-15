/** @file TextField.tsx — Labelled text input; the label is also the accessibility label. */
import React, { useEffect, useRef, type ElementRef } from 'react';
import { ActivityIndicator, Text, TextInput, View, StyleSheet, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useRevealOnFocus } from '../keyboard';

/**
 * Ref for an input that gives up the focus (and the keyboard) as soon as the field is locked.
 * @param busy Whether the field is locked.
 */
const useBlurWhenBusy = (busy: boolean) => {
  const input = useRef<ElementRef<typeof TextInput>>(null);
  useEffect(() => { if (busy) input.current?.blur(); }, [busy]);
  return input;
};

/**
 * Lock overlay of a field the AI is working on: spinner and text.
 * @param props The text.
 */
const BusyOverlay = ({ text }: { text: string }) => {
  const c = useTheme();
  return (
    <View pointerEvents="none" style={[styles.busy, { backgroundColor: c.card }]}>
      <ActivityIndicator testID="field-busy" color={c.accent} />
      <Text style={[styles.busyText, { color: c.text }]}>{text}</Text>
    </View>
  );
};

/**
 * Input with a visible label above it.
 * @param props label, value, change handler, optional error text (red frame and text below), optional busy text (locks the field and shows a spinner with it) and further TextInput props.
 */
export const TextField = ({ label, value, onChangeText, multiline = false, error, busyLabel, onFocus, onBlur, ...rest }: { label: string; value: string; onChangeText: (v: string) => void; error?: string | null; busyLabel?: string } & Omit<TextInputProps, 'value' | 'onChangeText'>) => {
  const c = useTheme();
  const reveal = useRevealOnFocus<ElementRef<typeof View>>();
  const input = useBlurWhenBusy(Boolean(busyLabel));
  const limit = multiline ? reveal.maxHeight : undefined;
  return (
    <View ref={reveal.ref} style={styles.wrap}>
      <Text style={[styles.label, { color: c.muted }]}>{label}</Text>
      <View>
        <TextInput
          ref={input}
          {...(busyLabel ? LOCKED : null)}
          value={value}
          onChangeText={onChangeText}
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          multiline={multiline}
          placeholderTextColor={c.muted}
          scrollEnabled={limit === undefined ? undefined : true}
          onFocus={(e) => { reveal.onFocus(); onFocus?.(e); }}
          onBlur={(e) => { reveal.onBlur(); onBlur?.(e); }}
          style={[styles.input, multiline ? styles.multi : null, limit === undefined ? null : { maxHeight: limit }, { color: c.text, borderColor: error ? c.traffic.red.fg : c.border, backgroundColor: c.card }]}
          {...rest}
        />
        {busyLabel ? <BusyOverlay text={busyLabel} /> : null}
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
    </View>
  );
};

/** Props of a locked field. */
const LOCKED = { editable: false, accessibilityState: { busy: true } } as const;

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
  busy: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 12, opacity: 0.92, alignItems: 'center', justifyContent: 'center', gap: 8 },
  busyText: { fontSize: TYPE.small, fontWeight: '700' },
  multi: { minHeight: 110, paddingTop: 10, textAlignVertical: 'top' },
});
