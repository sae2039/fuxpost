/** @file SetupSteps.tsx — The three pages of the setup assistant: personal data, signature, AI connection. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { CheckboxRow } from '../components/CheckboxRow';
import { ProfileFields } from '../components/ProfileFields';
import { SignaturePad } from '../components/SignaturePad';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import { composeProfile, normalizeProfile, validateProfile } from '../../domain/profile';

const PRIVACY_POINTS: { icon: IconName; key: MessageKey }[] = [
  { icon: 'lock', key: 'onboarding.privacy1' },
  { icon: 'shield', key: 'onboarding.privacy2' },
  { icon: 'sparkle', key: 'onboarding.privacy3' },
  { icon: 'alert', key: 'onboarding.privacy4' },
];

/**
 * Step 1: required personal data and the consent.
 * @param props onDone = goes to the next step.
 */
export const DataStep = ({ onDone }: { onDone: () => void }) => {
  const c = useTheme();
  const t = useT();
  const stored = useApp((s) => s.settings.profile);
  const updateSettings = useApp((s) => s.updateSettings);
  const [form, setForm] = useState(() => normalizeProfile(stored));
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const errors = validateProfile(form);

  /** Stores the personal data and goes on when all required fields are valid. */
  const save = async () => {
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    await updateSettings({ profile: composeProfile({ ...form, firstName: form.firstName.trim(), lastName: form.lastName.trim(), street: form.street.trim(), zip: form.zip.trim(), place: form.place.trim() }) });
    onDone();
  };

  return (
    <Screen testID="screen-setup">
      <SmallText>{t('setup.step', { n: 1, total: 3 })}</SmallText>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('setup.dataTitle')}</Text>
      <BodyText muted>{t('setup.dataText')}</BodyText>
      <Card><ProfileFields form={form} onChange={setForm} errors={tried ? errors : undefined} /></Card>
      <Card>
        {PRIVACY_POINTS.map((p) => (
          <View key={p.key} style={styles.point}>
            <Icon name={p.icon} color={c.accentText} />
            <View style={styles.pointText}><BodyText>{t(p.key)}</BodyText></View>
          </View>
        ))}
      </Card>
      <CheckboxRow checked={consent} onChange={setConsent} label={t('onboarding.consentLabel')} text={t('onboarding.consent')} />
      <Button label={t('common.next')} disabled={!consent} onPress={() => void save()} />
    </Screen>
  );
};

/**
 * Step 2: signature, can be skipped.
 * @param props onDone = goes to the next step.
 */
export const SignatureStep = ({ onDone }: { onDone: () => void }) => {
  const c = useTheme();
  const t = useT();
  const updateSettings = useApp((s) => s.updateSettings);
  return (
    <Screen testID="screen-setup">
      <SmallText>{t('setup.step', { n: 2, total: 3 })}</SmallText>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{t('setup.signatureTitle')}</Text>
      <BodyText muted>{t('setup.signatureText')}</BodyText>
      <SignaturePad onSave={(path) => void updateSettings({ signaturePath: path }).then(onDone)} />
      <Button label={t('setup.later')} variant="ghost" onPress={onDone} />
    </Screen>
  );
};

/**
 * Step 3: AI connection, can be skipped; finishing opens the scan page.
 * @param props onConnect = opens the connect form.
 */
export const AiStep = ({ onConnect }: { onConnect: () => void }) => {
  const c = useTheme();
  const t = useT();
  const ai = useApp((s) => s.settings.aiConnection);
  const finishOnboarding = useApp((s) => s.finishOnboarding);
  const finish = () => void finishOnboarding(null, true);
  return (
    <Screen testID="screen-setup">
      <View style={styles.hero}><Fuxi mood="reading" size={140} /></View>
      <SmallText>{t('setup.step', { n: 3, total: 3 })}</SmallText>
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
            <Button label={t('newLetter.connectAi')} variant="secondary" icon="sparkle" onPress={onConnect} />
          </>
        )}
      </Card>
      <Button label={t('setup.finish')} icon="camera" onPress={finish} />
      {ai ? null : <Button label={t('setup.later')} variant="ghost" onPress={finish} />}
    </Screen>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 8 },
  title: { fontSize: TYPE.title, fontWeight: '800', lineHeight: 34 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  pointText: { flex: 1 },
});
