/** @file LanguagePicker.tsx — Chips for the ten languages, each in its own name (Deutsch, English, فارسی …); stores the choice in the settings. */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { LANGUAGES, LANGUAGE_NATIVE_NAME } from '../../i18n/languages';
import { Chip } from './Chip';
import { useLanguage } from '../i18n';

/**
 * Language choice; the active language (chosen or from the device) is selected.
 */
export const LanguagePicker = () => {
  const active = useLanguage();
  const updateSettings = useApp((s) => s.updateSettings);
  return (
    <View style={styles.wrap}>
      {LANGUAGES.map((l) => (
        <Chip key={l} label={LANGUAGE_NATIVE_NAME[l]} selected={active === l} onPress={() => void updateSettings({ language: l })} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
