/** @file DeleteButton.tsx — Delete button with an in-app confirmation: first tap asks, "Endgültig löschen" deletes for good, "Abbrechen" keeps (A3). */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Button } from './Button';
import { Card, BodyText } from './Screen';
import { useT } from '../i18n';

type DeleteButtonProps = { label: string; question: string; onConfirm: () => void; accessibilityLabel?: string };

/**
 * Two-step delete: nothing is removed before the second, explicit tap.
 * @param props Button label, the question shown and the action on confirmation.
 */
export const DeleteButton = ({ label, question, onConfirm, accessibilityLabel }: DeleteButtonProps) => {
  const t = useT();
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button label={label} accessibilityLabel={accessibilityLabel} variant="ghost" icon="trash" onPress={() => setAsking(true)} />;
  return (
    <Card>
      <BodyText>{question}</BodyText>
      <View style={styles.row}>
        <Button label={t('common.deleteForever')} variant="danger" icon="trash" onPress={() => { setAsking(false); onConfirm(); }} />
        <Button label={t('common.cancel')} variant="secondary" onPress={() => setAsking(false)} />
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  row: { gap: 8 },
});
