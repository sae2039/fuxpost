/** @file RecoveryKeyScreen.tsx — Shows the 24 recovery words once; "Weiter" only after the user ticked that they saved them. */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Screen, Card, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { CheckboxRow } from '../components/CheckboxRow';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useT } from '../i18n';

/**
 * The recovery key page.
 * @param props words (24) and onDone, called after the confirmation.
 */
export const RecoveryKeyScreen = ({ words, onDone }: { words: string[]; onDone: () => void }) => {
  const c = useTheme();
  const t = useT();
  const [saved, setSaved] = useState(false);
  return (
    <Screen testID="screen-recovery" title={t('lock.recoveryTitle')} fuxi="guard" scroll>
      <BodyText>{t('lock.recoveryHint')}</BodyText>
      <Card>
        <View style={styles.grid}>
          {words.map((w, i) => (
            <Text key={i} testID="recovery-word" style={[styles.word, { color: c.text }]}>{`${i + 1}. ${w}`}</Text>
          ))}
        </View>
      </Card>
      <CheckboxRow checked={saved} onChange={setSaved} text={t('lock.recoverySaved')} label={t('lock.recoverySaved')} />
      <Button label={t('lock.continue')} onPress={() => { if (saved) onDone(); }} disabled={!saved} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  word: { width: '50%', fontSize: TYPE.body, fontWeight: '700' },
});
