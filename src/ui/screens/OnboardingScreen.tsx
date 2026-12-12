/** @file OnboardingScreen.tsx — First start in German: welcome, privacy consent, then first scan or the sample letter (spec O1–O3, S1); or restore from the Google Drive backup. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText, SectionTitle } from '../components/Screen';
import { LanguagePicker } from '../components/LanguagePicker';
import { useT } from '../i18n';
import { Button } from '../components/Button';
import { CheckboxRow } from '../components/CheckboxRow';
import { TextField } from '../components/TextField';
import { Fuxi } from '../icons/Fuxi';
import { Icon, type IconName } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { AI_PROVIDERS } from '../../domain/aiConnection';
import { AiConnectAssistant } from './AiConnectScreen';

const PRIVACY_POINTS: { icon: IconName; text: string }[] = [
  { icon: 'lock', text: 'Deine Briefe liegen verschlüsselt nur auf deinem Handy.' },
  { icon: 'shield', text: 'Name, Anschrift, IBAN und Kennnummern werden vor dem Senden auf dem Handy durch Platzhalter ersetzt.' },
  { icon: 'sparkle', text: 'Der Text geht nur an die KI, die du selbst verbindest.' },
  { icon: 'alert', text: 'Fuxpost erklärt Briefe, ist aber keine Rechtsberatung.' },
];

/**
 * Restore step: the 12 words from the old phone bring back all letters from Google Drive.
 * @param props onBack to the welcome step.
 */
const RestoreStep = ({ onBack }: { onBack: () => void }) => {
  const c = useTheme();
  const restore = useApp((s) => s.restoreFromBackup);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** Restores; on success the app opens by itself (onboarding is then done). */
  const submit = async () => {
    setBusy(true);
    setError(await restore(code));
    setBusy(false);
  };

  return (
    <Screen testID="screen-onboarding">
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Aus Sicherung wiederherstellen</Text>
      <BodyText muted>Melde dich mit dem Google-Konto an, in dem Fuxpost gesichert hat, und gib die 12 Wörter ein, die du beim Einrichten aufgeschrieben hast.</BodyText>
      <TextField label="Wiederherstellungscode (12 Wörter)" value={code} onChangeText={setCode} autoCapitalize="none" autoCorrect={false} multiline />
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label={busy ? 'Wird wiederhergestellt …' : 'Wiederherstellen'} icon="download" disabled={busy} onPress={() => void submit()} />
      <Button label="Zurück" variant="ghost" onPress={onBack} />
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
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Nie wieder eine Frist verpassen – und jeden Brief verstehen</Text>
        <BodyText muted>Fotografiere einen Brief. Fuxi sagt dir in einfachen Worten, was drinsteht, was du tun musst und bis wann.</BodyText>
        <Button label={t('common.next')} onPress={() => setStep(1)} />
        <Button label="Aus Sicherung wiederherstellen" variant="ghost" icon="download" onPress={() => setStep('restore')} />
      </Screen>
    );
  }

  if (step === 1) {
    return (
      <Screen testID="screen-onboarding">
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Deine Briefe bleiben bei dir</Text>
        <Card>
          {PRIVACY_POINTS.map((p) => (
            <View key={p.text} style={styles.point}>
              <Icon name={p.icon} color={c.accentText} />
              <View style={styles.pointText}><BodyText>{p.text}</BodyText></View>
            </View>
          ))}
        </Card>
        <CheckboxRow
          checked={consent}
          onChange={setConsent}
          label="Einwilligung Datenschutz"
          text="Ich habe die Datenschutzhinweise gelesen und bin einverstanden, dass gefilterter Brieftext zur Erklärung an die KI geht, die ich verbinde."
        />
        <Button label="Weiter" disabled={!consent} onPress={() => setStep(2)} />
      </Screen>
    );
  }

  return (
    <Screen testID="screen-onboarding">
      <View style={styles.hero}><Fuxi mood="reading" size={140} /></View>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Los geht’s</Text>
      <BodyText muted>Scanne deinen ersten Brief – oder probier Fuxpost mit einem Musterbrief aus. Den kannst du später mit einem Tipp löschen.</BodyText>
      <Card>
        {aiConnection ? (
          <View style={styles.point}>
            <Icon name="check" color={c.traffic.green.dot} />
            <View style={styles.pointText}><BodyText>{`KI verbunden: ${AI_PROVIDERS[aiConnection.provider].label}`}</BodyText></View>
          </View>
        ) : (
          <>
            <View style={styles.point}>
              <Icon name="sparkle" color={c.accentText} />
              <View style={styles.pointText}><BodyText>Damit Fuxi Briefe erklären kann, verbinde deine eigene KI. Das geht auch später im Profil.</BodyText></View>
            </View>
            <Button label="KI verbinden" variant="secondary" icon="sparkle" onPress={() => setStep('ai')} />
          </>
        )}
      </Card>
      <Button label="Ersten Brief scannen" icon="camera" onPress={() => void startWithScan()} />
      <Button label="Mit Musterbrief ausprobieren" variant="secondary" icon="fileText" onPress={() => void startWithSample()} />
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
