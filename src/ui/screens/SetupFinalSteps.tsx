/** @file SetupFinalSteps.tsx — The last three setup pages: privacy with consent, AI connection, start. */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { BodyText, Card } from '../components/Screen';
import { CheckboxRow } from '../components/CheckboxRow';
import { WizardScreen } from '../components/WizardScreen';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import type { StepProps } from './SetupSteps';

const PRIVACY_POINTS: { icon: IconName; key: MessageKey }[] = [
  { icon: 'lock', key: 'onboarding.privacy1' },
  { icon: 'shield', key: 'onboarding.privacy2' },
  { icon: 'sparkle', key: 'onboarding.privacy3' },
  { icon: 'alert', key: 'onboarding.privacy4' },
];

/**
 * One line with an icon and a text.
 * @param props icon, color of the icon, children = the text.
 */
const Point = ({ icon, color, children }: { icon: IconName; color: string; children: React.ReactNode }) => (
  <View style={styles.point}>
    <Icon name={icon} color={color} />
    <View style={styles.pointText}>{children}</View>
  </View>
);

/**
 * Page 4: the four privacy points; Weiter only with the consent.
 * @param props Step data.
 */
export const PrivacyStep = ({ onNext, ...frame }: StepProps) => {
  const c = useTheme();
  const t = useT();
  const [consent, setConsent] = useState(false);
  return (
    <WizardScreen testID="screen-setup" {...frame} title={t('setup.privacyTitle')} primary={{ label: t('common.next'), onPress: onNext, disabled: !consent }}>
      <Card>
        {PRIVACY_POINTS.map((p) => <Point key={p.key} icon={p.icon} color={c.accentText}><BodyText>{t(p.key)}</BodyText></Point>)}
      </Card>
      <CheckboxRow checked={consent} onChange={setConsent} label={t('onboarding.consentLabel')} text={t('onboarding.consent')} />
    </WizardScreen>
  );
};

/**
 * Page 5: AI connection; connect now or skip.
 * @param props Step data and onConnect = opens the connect form.
 */
export const AiStep = ({ onNext, onConnect, ...frame }: StepProps & { onConnect: () => void }) => {
  const c = useTheme();
  const t = useT();
  const ai = useApp((s) => s.settings.aiConnection);
  return (
    <WizardScreen
      testID="screen-setup"
      {...frame}
      title={t('setup.aiTitle')}
      primary={ai ? { label: t('common.next'), onPress: onNext } : { label: t('newLetter.connectAi'), onPress: onConnect }}
      secondary={ai ? undefined : { label: t('setup.later'), onPress: onNext }}
    >
      <Card>
        {ai
          ? <Point icon="check" color={c.traffic.green.dot}><BodyText>{t('onboarding.aiConnected', { name: AI_PROVIDERS[ai.provider].label })}</BodyText></Point>
          : <Point icon="sparkle" color={c.accentText}><BodyText>{t('onboarding.aiHint')}</BodyText></Point>}
      </Card>
    </WizardScreen>
  );
};

/**
 * Page 6: ready; the button ends the setup and opens the scan page.
 * @param props Step data (onNext ends the setup).
 */
export const StartStep = ({ onNext, ...frame }: StepProps) => {
  const t = useT();
  return (
    <WizardScreen testID="screen-setup" {...frame} title={t('setup.startTitle')} text={t('setup.startText')} primary={{ label: t('setup.start'), onPress: onNext }}>
      <View style={styles.hero}><Fuxi mood="reading" size={140} /></View>
    </WizardScreen>
  );
};

const styles = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: 8 },
  point: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: 44 },
  pointText: { flex: 1 },
});
