/** @file ToneChips.tsx — Row of tone chips (höflich, professionell, freundlich, locker, lustig). */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { TONES, type Tone } from '../../domain/tone';
import { Chip } from './Chip';
import { useT } from '../i18n';

/**
 * Tone choice.
 * @param props Selected tone (or null), the change handler and whether the chips are locked.
 */
export const ToneChips = ({ value, onChange, disabled = false }: { value: Tone | null; onChange: (tone: Tone) => void; disabled?: boolean }) => {
  const t = useT();
  return (
    <View style={styles.row}>
      {TONES.map((tone) => <Chip key={tone} label={t(`tone.${tone}`)} selected={value === tone} disabled={disabled} onPress={() => onChange(tone)} />)}
    </View>
  );
};

const styles = StyleSheet.create({ row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 } });
