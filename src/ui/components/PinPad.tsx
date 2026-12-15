/** @file PinPad.tsx — The four-digit keypad with dots, shared by the lock screen and the start lock before the database is open. */
import React, { useRef, useState } from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

const PIN_LENGTH = 4;
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

/**
 * PIN keypad; calls onSubmit with the four digits and shows the returned error text.
 * @param props onSubmit gets the PIN and returns an error text (or null when the PIN was fine).
 */
export const PinPad = ({ onSubmit }: { onSubmit: (pin: string) => Promise<string | null> }) => {
  const c = useTheme();
  const t = useT();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const checking = useRef(false);

  /** Adds a digit; hands the PIN over when four digits are entered. */
  const press = async (key: string) => {
    if (checking.current) return;
    if (key === 'del') { setPin(pin.slice(0, -1)); return; }
    const next = pin + key;
    setError(null);
    if (next.length < PIN_LENGTH) { setPin(next); return; }
    setPin('');
    checking.current = true;
    try {
      setError(await onSubmit(next));
    } finally {
      checking.current = false;
    }
  };

  return (
    <>
      <View style={styles.dots} accessibilityLabel={t('lock.digits', { n: pin.length })}>
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View key={i} style={[styles.dot, { borderColor: c.text, backgroundColor: i < pin.length ? c.text : 'transparent' }]} />
        ))}
      </View>
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : <Text style={styles.error}> </Text>}
      <View style={styles.pad}>
        {KEYS.map((k, i) => (k === '' ? <View key={i} style={styles.key} /> : (
          <Pressable key={i} onPress={() => void press(k)} accessibilityRole="button" accessibilityLabel={k === 'del' ? t('lock.delete') : t('lock.digit', { n: k })} style={[styles.key, { backgroundColor: c.card }]}>
            {k === 'del' ? <Icon name="back" color={c.text} /> : <Text style={[styles.keyText, { color: c.text }]}>{k}</Text>}
          </Pressable>
        )))}
      </View>
    </>
  );
};

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', gap: 16 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  error: { fontSize: TYPE.body, fontWeight: '700', minHeight: 22 },
  pad: { flexDirection: 'row', flexWrap: 'wrap', width: 270, gap: 15, justifyContent: 'center' },
  key: { width: 76, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontSize: 26, fontWeight: '700' },
});
