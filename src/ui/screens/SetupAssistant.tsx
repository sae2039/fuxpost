/** @file SetupAssistant.tsx — After the first sign-in: personal data (required), signature and AI connection (each with "Später"), then straight to the scan page. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { CheckboxRow } from '../components/CheckboxRow';
import { TextField } from '../components/TextField';
import { SignaturePad } from '../components/SignaturePad';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import { composeProfile, normalizeProfile, validateProfile } from '../../domain/profile';
import { AiConnectAssistant } from './AiConnectScreen';

const PRIVACY_POINTS: { icon: IconName; key: MessageKey }[] = [
  { icon: 'lock', key: 'onboarding.privacy1' },
  { icon: 'shield', key: 'onboarding.privacy2' },
  { icon: 'sparkle', key: 'onboarding.privacy3' },
  { icon: 'alert', key: 'onboarding.privacy4' },
];

type Step = 'data' | 'signature' | 'ai' | 'aiConnect';

/**
 * Three-step setup; the personal data are required, signature and AI can wait.
 */
export const SetupAssistant = () => {
  const c = useTheme();
  const t = useT();
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const finishOnboarding = useApp((s) => s.finishOnboarding);
  const [step, setStep] = useState<Step>('data');
  const [form, setForm] = useState(() => normalizeProfile(settings.profile));
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const errors = validateProfile(form);
  const invalid = Object.values(errors).some(Boolean);

  /** Stores the personal data and goes on when all required fields are valid. */
  const saveData = async () => {
    setTried(true);
    if (invalid) return;
    await updateSettings({ profile: composeProfile({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), street: form.street.trim(), zip: form.zip.trim(), place: form.place.trim() }) });
    setStep('signature');
  };

  /**
   * Stores the drawn signature and goes on.
   * @param path SVG path.
   */
  const saveSignature = async (path: string) => {
    await updateSettings({ signaturePath: path });
    setStep('ai');
  };

  /**
   * Field helper: label, value, error text only after the first try.
   * @param key Profile part. @param label Text key.
   */
  const field = (key: 'firstName' | 'lastName' | 'street' | 'zip' | 'place', label: MessageKey, extra: object = {}) => (
    <View>
      <TextField label={t(label)} value={form[key]} onChangeText={(v) => setForm({ ...form, [key]: v })} {...extra} />
      {tried && errors[key] ? <SmallText color={c.traffic.red.fg}>{t(errors[key] as MessageKey)}</SmallText> : null}
    </View>
  );

  if (step === 'aiConnect') return <AiConnectAssistant onDone={() => setStep('ai')} onExit={() => setStep('ai')} canPreview={false} />;

  if (step === 'data') {
    return (
      <Screen testID="screen-setup">
        <SmallText>{t('setup.step', { n: 1 })}</SmallText>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('setup.dataTitle')}</Text>
        <BodyText muted>{t('setup.dataText')}</BodyText>
        <Card>
          {field('firstName', 'profile.firstName', { autoComplete: 'given-name' })}
          {field('lastName', 'profile.lastName', { autoComplete: 'family-name' })}
          {field('street', 'profile.street', { autoComplete: 'street-address' })}
          {field('zip', 'profile.zip', { keyboardType: 'number-pad', maxLength: 5, autoComplete: 'postal-code' })}
          {field('place', 'profile.place')}
        </Card>
        <Card>
          {PRIVACY_POINTS.map((p) => (
            <View key={p.key} style={styles.point}>
              <Icon name={p.icon} color={c.accentText} />
              <View style={styles.pointText}><BodyText>{t(p.key)}</BodyText></View>
            </View>
          ))}
        </Card>
        <CheckboxRow checked={consent} onChange={setConsent} label={t('onboarding.consentLabel')} text={t('onboarding.consent')} />
        <Button label={t('common.next')} disabled={!consent} onPress={() => void saveData()} />
      </Screen>
    );
  }

  if (step === 'signature') {
    return (
      <Screen testID="screen-setup">
        <SmallText>{t('setup.step', { n: 2 })}</SmallText>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('setup.signatureTitle')}</Text>
        <BodyText muted>{t('setup.signatureText')}</BodyText>
        <SignaturePad onSave={(p) => void saveSignature(p)} />
        <Button label={t('setup.later')} variant="ghost" onPress={() => setStep('ai')} />
      </Screen>
    );
  }

  const ai = settings.aiConnection;
  return (
    <Screen testID="screen-setup">
      <View style={styles.hero}><Fuxi mood="reading" size={140} /></View>
      <SmallText>{t('setup.step', { n: 3 })}</SmallText>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('setup.aiTitle')}</Text>
      <Card>
        {ai ? (
          <View style={styles.point}>
            <Icon name="check" color={c.traffic.green.dot} />
            <View style={styles.pointText}><BodyText>{t('onboarding.aiConnected', { name: AI_PROVIDERS[ai.provider].label })}</BodyText></View>
          </View>
        ) : (
          <>
            <View style={styles.point}>
              <Icon name="sparkle" color={c.accentText} />
              <View style={styles.pointText}><BodyText>{t('onboarding.aiHint')}</BodyText></View>
            </View>
            <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={() => setStep('aiConnect')} />
          </>
        )}
      </Card>
      <Button label={t('setup.finish')} icon="camera" onPress={() => void finishOnboarding(null, true)} />
      {ai ? null : <Button label={t('setup.later')} variant="ghost" onPress={() => void finishOnboarding(null, true)} />}
    </Screen>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 8 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  pointText: { flex: 1 },
});
