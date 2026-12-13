/** @file OnboardingScreen.tsx — First start: language, welcome, privacy consent, then first scan or the sample letter (spec O1–O3, S1); or restore from the Google Drive backup. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText, SectionTitle } from '../components/Screen';
import { LanguagePicker } from '../components/LanguagePicker';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';
import { Button } from '../components/Button';
import { CheckboxRow } from '../components/CheckboxRow';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import { AiConnectAssistant } from './AiConnectScreen';

const PRIVACY_POINTS: { icon: IconName; key: MessageKey }[] = [
  { icon: 'lock', key: 'onboarding.privacy1' },
  { icon: 'shield', key: 'onboarding.privacy2' },
  { icon: 'sparkle', key: 'onboarding.privacy3' },
  { icon: 'alert', key: 'onboarding.privacy4' },
];

/**
 * Restore step: the 12 words from the old phone bring back all letters from Google Drive.
 * @param props onBack to the welcome step.
 */
const RestoreStep = ({ onBack }: { onBack: () => void }) => {
  const c = useTheme();
  const t = useT();
  const restoreFromCloud = useApp((s) => s.restoreFromCloud);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Restores; on success the app opens by itself (onboarding is then done). */
  const submit = async () => {
    setBusy(true);
    setError(await restoreFromCloud({ provider: 'google' }, code));
    setBusy(false);
  };

  return (
    <Screen testID="screen-onboarding">
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('onboarding.restore')}</Text>
      <BodyText muted>{t('restore.hint')}</BodyText>
      <TextField label={t('backup.password')} value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} secureTextEntry />
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label={busy ? t('restore.busy') : t('restore.button')} icon="download" disabled={busy} onPress={() => void submit()} />
      <Button label={t('common.back')} variant="ghost" onPress={onBack} />
    </Screen>
  );
};

/**
 * Three-step onboarding; ends with the sample letter or the import sheet, or restores a backup.
 */
export const OnboardingScreen = () => {
  const c = useTheme();
  const t = useT();
  const [step, setStep] = useState<number | 'restore' | 'ai'>(0);
  const aiConnection = useApp((s) => s.settings.aiConnection);
  const [consent, setConsent] = useState(false);
  const createSample = useApp((s) => s.createSample);
  const finish = useApp((s) => s.finishOnboarding);
  const openSheet = useApp((s) => s.openSheet);

  /** Stores the sample letter and opens it. */
  const startWithSample = async () => {
    const id = await createSample();
    await finish(id);
  };

  /** Finishes onboarding and opens the import sheet. */
  const startWithScan = async () => {
    await finish(null);
    openSheet({ kind: 'import' });
  };

  if (step === 'restore') return <RestoreStep onBack={() => setStep(0)} />;
  if (step === 'ai') return <AiConnectAssistant onDone={() => setStep(2)} onExit={() => setStep(2)} canPreview={false} />;

  if (step === 0) {
    return (
      <Screen testID="screen-onboarding">
        <View style={styles.hero}><Fuxi mood="hero" size={160} /></View>
        <Card>
          <SectionTitle>{t('onboarding.languageTitle')}</SectionTitle>
          <LanguagePicker />
        </Card>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('onboarding.title')}</Text>
        <BodyText muted>{t('onboarding.intro')}</BodyText>
        <Button label={t('common.next')} onPress={() => setStep(1)} />
        <Button label={t('onboarding.restore')} variant="ghost" icon="download" onPress={() => setStep('restore')} />
      </Screen>
    );
  }

  if (step === 1) {
    return (
      <Screen testID="screen-onboarding">
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('onboarding.privacyTitle')}</Text>
        <Card>
          {PRIVACY_POINTS.map((p) => (
            <View key={p.key} style={styles.point}>
              <Icon name={p.icon} color={c.accentText} />
              <View style={styles.pointText}><BodyText>{t(p.key)}</BodyText></View>
            </View>
          ))}
        </Card>
        <CheckboxRow
          checked={consent}
          onChange={setConsent}
          label={t('onboarding.consentLabel')}
          text={t('onboarding.consent')}
        />
        <Button label={t('common.next')} disabled={!consent} onPress={() => setStep(2)} />
      </Screen>
    );
  }

  return (
    <Screen testID="screen-onboarding">
      <View style={styles.hero}><Fuxi mood="reading" size={140} /></View>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('onboarding.startTitle')}</Text>
      <BodyText muted>{t('onboarding.startText')}</BodyText>
      <Card>
        {aiConnection ? (
          <View style={styles.point}>
            <Icon name="check" color={c.traffic.green.dot} />
            <View style={styles.pointText}><BodyText>{t('onboarding.aiConnected', { name: AI_PROVIDERS[aiConnection.provider].label })}</BodyText></View>
          </View>
        ) : (
          <>
            <View style={styles.point}>
              <Icon name="sparkle" color={c.accentText} />
              <View style={styles.pointText}><BodyText>{t('onboarding.aiHint')}</BodyText></View>
            </View>
            <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={() => setStep('ai')} />
          </>
        )}
      </Card>
      <Button label={t('onboarding.scan')} icon="camera" onPress={() => void startWithScan()} />
      <Button label={t('onboarding.sample')} variant="secondary" icon="fileText" onPress={() => void startWithSample()} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 24 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  pointText: { flex: 1 },
  error: { fontSize: TYPE.small, fontWeight: '700' },
});
