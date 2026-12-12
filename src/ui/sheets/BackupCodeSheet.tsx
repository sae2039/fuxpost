/** @file BackupCodeSheet.tsx — Shows the 12-word recovery code once; the backup is switched on only after the user confirms writing it down. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { useSheetAction } from '../hooks';
import { confirmBackupSetup, type BackupSetup } from '../../services/backupService';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { CheckboxRow } from '../components/CheckboxRow';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * Recovery code sheet.
 * @param props Result of the first setup step (code, account, existing backup).
 */
export const BackupCodeSheet = ({ setup }: { setup: BackupSetup }) => {
  const c = useTheme();
  const { close, act } = useSheetAction();
  const [written, setWritten] = useState(false);
  const words = setup.code.split(' ');

  return (
    <BottomSheet title="Dein Wiederherstellungscode" onClose={close} testID="sheet-backupCode">
      <BodyText muted>Fuxpost sichert verschlüsselt in den versteckten App-Ordner dieses Google-Kontos:</BodyText>
      <BodyText>{setup.account}</BodyText>
      <View style={[styles.grid, { borderColor: c.border, backgroundColor: c.card }]}>
        {words.map((w, i) => (
          <Text key={`${i}-${w}`} accessibilityLabel={`Wort ${i + 1}`} style={[styles.word, { color: c.text }]}>
            <Text style={{ color: c.muted }}>{i + 1}. </Text>{w}
          </Text>
        ))}
      </View>
      <Text style={[styles.warn, { color: c.traffic.red.fg }]}>
        Schreib die 12 Wörter auf Papier und bewahre sie gut auf. Nur damit kannst du deine Briefe auf einem neuen Handy zurückholen. Fuxpost und Google kennen den Code nicht und können ihn nicht wiederherstellen.
      </Text>
      {setup.existingBackup ? (
        <Text style={[styles.warn, { color: c.traffic.yellow.fg }]}>
          In diesem Google-Konto gibt es schon eine Fuxpost-Sicherung. Sie wird durch die Daten dieses Handys ersetzt. Willst du sie lieber auf dieses Handy holen? Dann schließe dieses Fenster, lösche unter „Daten“ alles und wähle beim Neustart „Aus Sicherung wiederherstellen“.
        </Text>
      ) : null}
      <CheckboxRow checked={written} onChange={setWritten} label="Wörter aufgeschrieben" text="Ich habe die 12 Wörter aufgeschrieben." />
      <Button
        label="Sicherung einschalten"
        icon="cloud"
        disabled={!written}
        onPress={() => void act((d) => confirmBackupSetup(d, setup), (r) => (r === 'done' ? 'Sicherung ist eingeschaltet' : 'Sicherung ist eingeschaltet – sie läuft, sobald du online bist'))}
      />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderRadius: 12, padding: 12, rowGap: 8 },
  word: { width: '50%', fontSize: TYPE.body, fontWeight: '700' },
  warn: { fontSize: TYPE.small, fontWeight: '700' },
});
