/** @file LanguageButton.tsx — Small pill with the active language; opens a window with the language choice, so every page can be read in the own language from the first screen on. */
import React, { useState } from 'react';
import { Modal, Pressable, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANGUAGE_NATIVE_NAME } from '../../i18n/languages';
import { Button } from '../components/Button';
import { LanguagePicker } from '../components/LanguagePicker';
import { useTheme } from '../theme/useTheme';
import { MIN_TOUCH, TYPE } from '../theme/tokens';
import { useDirection, useLanguage, useT } from '../i18n';

/**
 * Language button with its choice window.
 */
export const LanguageButton = () => {
  const c = useTheme();
  const t = useT();
  const language = useLanguage();
  const direction = useDirection();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('auth.languageButton')}
        style={[styles.pill, { borderColor: c.border, backgroundColor: c.card, top: insets.top + 8 }]}
      >
        <Text style={[styles.label, { color: c.muted }]}>{LANGUAGE_NATIVE_NAME[language]}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <View testID="language-modal-root" style={[styles.backdrop, { direction }]}>
          <View style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + 16 }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('auth.languageButton')}</Text>
            <LanguagePicker />
            <Button label={t('common.close')} variant="secondary" onPress={() => setOpen(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  pill: { position: 'absolute', right: 16, minHeight: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, borderWidth: 1, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: TYPE.small, fontWeight: '700' },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 16 },
  title: { fontSize: TYPE.section, fontWeight: '800' },
});
