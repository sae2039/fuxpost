/** @file ProfileScreen.tsx — "Profil" tab: sender data, signature, design, default reminders, app lock with PIN, privacy switches, backup, delete all data (spec P1–P6, F1). */
import React, { useEffect, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../../state/AppContext';
import type { ReminderDefaults } from '../../domain/types';
import { wipeEverything } from '../../services/dataReset';
import { Screen, Card, SectionTitle, BodyText } from '../components/Screen';
import { SwitchRow } from '../components/Switch';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { SIGNATURE_BOX } from '../components/SignaturePad';
import { BackupSection } from './BackupSection';
import { AiConnectionSection } from './AiConnectionSection';
import { LanguagePicker } from '../components/LanguagePicker';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { TYPE } from '../theme/tokens';

const REMINDER_LABEL: Record<keyof ReminderDefaults, string> = { d7: '7 Tage vorher', d2: '2 Tage vorher', d0: 'Am Fristtag' };

/**
 * PIN setup shown when the lock is switched on without a PIN: enter twice.
 * @param props onDone after saving or cancelling.
 */
const PinSetup = ({ onDone }: { onDone: () => void }) => {
  const c = useTheme();
  const setPin = useApp((s) => s.setPin);
  const [pin, setPinText] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);

  /** Checks both inputs and stores the PIN. */
  const save = async () => {
    if (!/^\d{4}$/.test(pin)) { setError('Die PIN muss aus 4 Ziffern bestehen.'); return; }
    if (pin !== repeat) { setError('Die PINs stimmen nicht überein.'); return; }
    if (await setPin(pin)) onDone();
  };

  return (
    <Card>
      <TextField label="Neue PIN" value={pin} onChangeText={setPinText} keyboardType="number-pad" secureTextEntry maxLength={4} />
      <TextField label="PIN wiederholen" value={repeat} onChangeText={setRepeat} keyboardType="number-pad" secureTextEntry maxLength={4} />
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label="PIN speichern" onPress={() => void save()} />
    </Card>
  );
};

/**
 * Profile tab.
 */
export const ProfileScreen = () => {
  const c = useTheme();
  const t = useT();
  const settings = useApp((s) => s.settings);
  const updateSettings = useApp((s) => s.updateSettings);
  const openSheet = useApp((s) => s.openSheet);
  const showToast = useApp((s) => s.showToast);
  const run = useApp((s) => s.run);
  const [profile, setProfile] = useState(settings.profile);
  const [pinSetup, setPinSetup] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => { setProfile(settings.profile); }, [settings.profile]);

  /** Stores the sender data. */
  const saveProfile = async () => {
    await updateSettings({ profile: { ...profile, name: profile.name.trim(), street: profile.street.trim(), city: profile.city.trim() } });
    showToast('Profil gespeichert');
  };

  /**
   * Switches the lock; without a PIN the PIN setup opens first.
   * @param on New state.
   */
  const toggleLock = (on: boolean) => {
    if (on && !settings.pinHash) { setPinSetup(true); return; }
    setPinSetup(false);
    void updateSettings({ lockEnabled: on });
  };

  return (
    <Screen testID="screen-profile" title={t('tab.profile')}>
      <SectionTitle>{t('profile.language')}</SectionTitle>
      <Card>
        <BodyText muted>{t('profile.languageHint')}</BodyText>
        <LanguagePicker />
      </Card>

      <SectionTitle>{t('profile.sender')}</SectionTitle>
      <Card>
        <TextField label="Name" value={profile.name} onChangeText={(v) => setProfile({ ...profile, name: v })} autoComplete="name" />
        <TextField label="Straße und Hausnummer" value={profile.street} onChangeText={(v) => setProfile({ ...profile, street: v })} />
        <TextField label="PLZ und Ort" value={profile.city} onChangeText={(v) => setProfile({ ...profile, city: v })} />
        <TextField label="E-Mail" value={profile.email} onChangeText={(v) => setProfile({ ...profile, email: v })} keyboardType="email-address" autoCapitalize="none" />
        <TextField label="Telefon" value={profile.phone} onChangeText={(v) => setProfile({ ...profile, phone: v })} keyboardType="phone-pad" />
        <Button label="Profil speichern" onPress={() => void saveProfile()} />
      </Card>

      <AiConnectionSection />

      <SectionTitle>{t('profile.signature')}</SectionTitle>
      <Card>
        {settings.signaturePath ? (
          <View style={styles.signature}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${SIGNATURE_BOX.width} ${SIGNATURE_BOX.height}`}>
              <Path d={settings.signaturePath} fill="none" stroke="#1F2A44" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
        ) : <BodyText muted>Noch keine Unterschrift.</BodyText>}
        <Button label="Unterschrift zeichnen" variant="secondary" icon="signature" onPress={() => openSheet({ kind: 'signature' })} />
      </Card>

      <SectionTitle>{t('profile.appearance')}</SectionTitle>
      <SwitchRow label="Dunkler Modus" value={settings.theme === 'dark'} onChange={(v) => void updateSettings({ theme: v ? 'dark' : 'light' })} />

      <SectionTitle>{t('profile.reminders')}</SectionTitle>
      {(Object.keys(REMINDER_LABEL) as (keyof ReminderDefaults)[]).map((k) => (
        <SwitchRow key={k} label={REMINDER_LABEL[k]} detail="um 08:00 Uhr" value={settings.defaultReminders[k]} onChange={(v) => void updateSettings({ defaultReminders: { ...settings.defaultReminders, [k]: v } })} />
      ))}

      <SectionTitle>{t('profile.security')}</SectionTitle>
      <SwitchRow label="App-Sperre" detail="PIN oder Face ID / Fingerabdruck; sperrt nach 5 Minuten im Hintergrund" value={pinSetup || settings.lockEnabled} onChange={toggleLock} />
      {pinSetup ? <PinSetup onDone={() => { setPinSetup(false); showToast('PIN gespeichert – App-Sperre ist an'); }} /> : null}
      <SwitchRow label="Datenschutz-Modus" detail="Name, Anschrift und sensible Nummern vor dem Senden auf dem Handy durch Platzhalter ersetzen" value={settings.privacyMode} onChange={(v) => void updateSettings({ privacyMode: v })} />
      <SwitchRow label="Beträge auf Sperrbildschirm ausblenden" detail="Mitteilungen zeigen dann keinen Euro-Betrag" value={settings.hideAmountsOnLockScreen} onChange={(v) => void updateSettings({ hideAmountsOnLockScreen: v })} />

      <BackupSection />

      <SectionTitle>{t('profile.data')}</SectionTitle>
      <Card>
        <BodyText muted>Löscht alle Briefe, Bilder, Erinnerungen, dein Profil und alle Einstellungen auf diesem Handy. Eine Sicherung in Google Drive bleibt erhalten.</BodyText>
        {!confirmWipe ? (
          <Button label="Alle Daten löschen" variant="danger" icon="trash" onPress={() => setConfirmWipe(true)} />
        ) : (
          <>
            <Text style={[styles.error, { color: c.traffic.red.fg }]}>Wirklich alles löschen? Das kann nicht rückgängig gemacht werden.</Text>
            <Button label="Endgültig löschen" variant="danger" icon="trash" onPress={() => void run(wipeEverything)} />
            <Button label="Abbrechen" variant="ghost" onPress={() => setConfirmWipe(false)} />
          </>
        )}
      </Card>
    </Screen>
  );
};

const styles = StyleSheet.create({
  error: { fontSize: TYPE.small, fontWeight: '700' },
  signature: { width: '100%', aspectRatio: SIGNATURE_BOX.width / SIGNATURE_BOX.height, backgroundColor: '#FFFFFF', borderRadius: 12 },
});
