/** @file WizardScreen.tsx — Frame of every setup page: back arrow, progress bar with "Schritt x von n", scrolling content and a fixed footer with the big button; the keyboard never covers fields or button. */
import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useDirection, useT } from '../i18n';
import { Button, IconButton } from './Button';
import { ProgressBar } from './ProgressBar';
import { BodyText, FooterBar } from './Screen';

type Action = { label: string; onPress: () => void; disabled?: boolean };

type WizardProps = {
  testID: string;
  /** Number of this page, counted from 1. */
  step: number;
  total: number;
  title: string;
  text?: string;
  onBack?: () => void;
  primary: Action;
  secondary?: Omit<Action, 'disabled'>;
  children: React.ReactNode;
};

/**
 * One page of the setup assistant.
 * @param props Test id, step counter, title, optional text, back action, buttons and content.
 */
export const WizardScreen = ({ testID, step, total, title, text, onBack, primary, secondary, children }: WizardProps) => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const direction = useDirection();
  return (
    <View testID={testID} style={[styles.page, { backgroundColor: c.bg, paddingTop: insets.top, direction }]}>
      <View style={styles.header}>
        <View style={styles.backSlot}>{onBack ? <IconButton icon="back" label={t('common.back')} onPress={onBack} /> : null}</View>
        <View style={styles.progress}>
          <ProgressBar value={step} max={total} />
          <Text style={[styles.step, { color: c.muted }]}>{t('setup.step', { n: step, total })}</Text>
        </View>
      </View>
      <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{title}</Text>
          {text ? <BodyText muted>{text}</BodyText> : null}
          {children}
        </ScrollView>
        <FooterBar>
          <View style={styles.actions}>
            <Button label={primary.label} disabled={primary.disabled} onPress={primary.onPress} />
            {secondary ? <Button label={secondary.label} variant="ghost" onPress={secondary.onPress} /> : null}
          </View>
        </FooterBar>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4 },
  backSlot: { width: 44, height: 44 },
  progress: { flex: 1, gap: 6 },
  step: { fontSize: TYPE.small, fontWeight: '700' },
  content: { padding: 20, gap: 16, paddingBottom: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
  actions: { flex: 1, gap: 4 },
});
