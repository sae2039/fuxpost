/** @file ProfileScreen.tsx — "Profil" tab: language, sender data, signature, design, default reminders, app lock with PIN, privacy switches, backup, delete all data (spec P1–P6, F1). */
import React, { useEffect, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useApp } from '../../state/AppContext';
import type { ReminderDefaults } from '../../domain/types';
import { wipeEverything } from '../../services/dataReset';
import type { MessageKey } from '../../i18n/translate';
import { Screen, Card, SectionTitle, BodyText, ErrorText } from '../components/Screen';
import { SwitchRow } from '../components/Switch';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { SIGNATURE_BOX } from '../components/SignaturePad';
import { BackupSection } from './BackupSection';
import { AccountSection } from './AccountSection';
import { composeProfile, normalizeProfile, validateProfile } from '../../domain/profile';
import { AiConnectionSection } from './AiConnectionSection';
import { LanguagePicker } from '../components/LanguagePicker';
import { LayoutPicker } from '../components/LayoutPicker';
import { useTheme } from '../theme/useTheme';
import { useT } from '../i18n';
import { TYPE } from '../theme/tokens';

const REMINDER_LABEL: Record<keyof ReminderDefaults, MessageKey> = { d7: 'profile.d7', d2: 'profile.d2', d0: 'profile.d0' };

/**
 * PIN setup shown when the lock is switched on without a PIN: enter twice.
 * @param props onDone after saving or cancelling.
 */
const PinSetup = ({ onDone }: { onDone: () => void }) => {
  const c = useTheme();
  const t = useT();
  const setPin = useApp((s) => s.setPin);
  const [pin, setPinText] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);

  /** Checks both inputs and stores the PIN. */
  const save = async () => {
    if (!/^\d{4}$/.test(pin)) { setError(t('profile.pinFormat')); return; }
    if (pin !== repeat) { setError(t('profile.pinMismatch')); return; }
    if (await setPin(pin)) onDone();
  };

  return (
    <Card>
      <TextField label={t('profile.newPin')} value={pin} onChangeText={setPinText} keyboardType="number-pad" secureTextEntry maxLength={4} />
      <TextField label={t('profile.repeatPin')} value={repeat} onChangeText={setRepeat} keyboardType="number-pad" secureTextEntry maxLength={4} />
      {error ? <Text accessibilityLiveRegion="assertive" style={[styles.error, { color: c.traffic.red.fg }]}>{error}</Text> : null}
      <Button label={t('profile.savePin')} onPress={() => void save()} />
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
  const [profile, setProfile] = useState(() => normalizeProfile(settings.profile));
  const [profileError, setProfileError] = useState<string | null>(null);
  const [pinSetup, setPinSetup] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => { setProfile(normalizeProfile(settings.profile)); }, [settings.profile]);

  /** Stores the sender data. */
  const saveProfile = async () => {
    const errors = validateProfile(profile);
    const first = Object.values(errors).find(Boolean);
    if (first) { setProfileError(t(first)); return; }
    setProfileError(null);
    await updateSettings({ profile: composeProfile({ ...profile, firstName: profile.firstName.trim(), lastName: profile.lastName.trim(), street: profile.street.trim(), zip: profile.zip.trim(), place: profile.place.trim() }) });
    showToast(t('profile.saved'));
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
      <AccountSection />
      <SectionTitle>{t('profile.language')}</SectionTitle>
      <Card>
        <BodyText muted>{t('profile.languageHint')}</BodyText>
        <LanguagePicker />
      </Card>
      <SectionTitle>{t('profile.explainLanguage')}</SectionTitle>
      <Card>
        <BodyText muted>{t('profile.explainLanguageHint')}</BodyText>
        <LanguagePicker field="explanationLanguage" />
      </Card>

      <SectionTitle>{t('editor.layout')}</SectionTitle>
      <Card>
        <LayoutPicker layout={settings.letterLayout} onChange={(l) => void updateSettings({ letterLayout: l })} />
      </Card>

      <SectionTitle>{t('profile.sender')}</SectionTitle>
      <Card>
        <TextField label={t('profile.firstName')} value={profile.firstName} onChangeText={(v) => setProfile({ ...profile, firstName: v })} autoComplete="given-name" />
        <TextField label={t('profile.lastName')} value={profile.lastName} onChangeText={(v) => setProfile({ ...profile, lastName: v })} autoComplete="family-name" />
        <TextField label={t('profile.street')} value={profile.street} onChangeText={(v) => setProfile({ ...profile, street: v })} />
        <TextField label={t('profile.zip')} value={profile.zip} onChangeText={(v) => setProfile({ ...profile, zip: v })} keyboardType="number-pad" maxLength={5} autoComplete="postal-code" />
        <TextField label={t('profile.place')} value={profile.place} onChangeText={(v) => setProfile({ ...profile, place: v })} />
        <TextField label={t('profile.email')} value={profile.email} onChangeText={(v) => setProfile({ ...profile, email: v })} keyboardType="email-address" autoCapitalize="none" />
        <TextField label={t('profile.phone')} value={profile.phone} onChangeText={(v) => setProfile({ ...profile, phone: v })} keyboardType="phone-pad" />
        {profileError ? <ErrorText>{profileError}</ErrorText> : null}
        <Button label={t('profile.save')} onPress={() => void saveProfile()} />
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
        ) : <BodyText muted>{t('profile.noSignature')}</BodyText>}
        <Button label={t('profile.drawSignature')} variant="secondary" icon="signature" onPress={() => openSheet({ kind: 'signature' })} />
      </Card>

      <SectionTitle>{t('profile.appearance')}</SectionTitle>
      <SwitchRow label={t('profile.dark')} value={settings.theme === 'dark'} onChange={(v) => void updateSettings({ theme: v ? 'dark' : 'light' })} />

      <SectionTitle>{t('profile.reminders')}</SectionTitle>
      {(Object.keys(REMINDER_LABEL) as (keyof ReminderDefaults)[]).map((k) => (
        <SwitchRow key={k} label={t(REMINDER_LABEL[k])} detail={t('profile.at8')} value={settings.defaultReminders[k]} onChange={(v) => void updateSettings({ defaultReminders: { ...settings.defaultReminders, [k]: v } })} />
      ))}

      <SectionTitle>{t('profile.security')}</SectionTitle>
      <SwitchRow label={t('profile.lock')} detail={t('profile.lockHint')} value={pinSetup || settings.lockEnabled} onChange={toggleLock} />
      {pinSetup ? <PinSetup onDone={() => { setPinSetup(false); showToast(t('profile.pinSaved')); }} /> : null}
      <SwitchRow label={t('profile.privacy')} detail={t('profile.privacyHint')} value={settings.privacyMode} onChange={(v) => void updateSettings({ privacyMode: v })} />
      <SwitchRow label={t('profile.hideAmounts')} detail={t('profile.hideAmountsHint')} value={settings.hideAmountsOnLockScreen} onChange={(v) => void updateSettings({ hideAmountsOnLockScreen: v })} />

      <BackupSection />

      <SectionTitle>{t('profile.data')}</SectionTitle>
      <Card>
        <BodyText muted>{t('profile.wipeHint')}</BodyText>
        {!confirmWipe ? (
          <Button label={t('profile.wipe')} variant="danger" icon="trash" onPress={() => setConfirmWipe(true)} />
        ) : (
          <>
            <Text style={[styles.error, { color: c.traffic.red.fg }]}>{t('profile.wipeConfirm')}</Text>
            <Button label={t('profile.wipeFinal')} variant="danger" icon="trash" onPress={() => void run(wipeEverything)} />
            <Button label={t('common.cancel')} variant="ghost" onPress={() => setConfirmWipe(false)} />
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
