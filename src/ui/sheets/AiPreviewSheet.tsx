/** @file AiPreviewSheet.tsx — Before the first send: shows the exact text that goes to the user's AI, with the placeholders highlighted. */
import React, { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { BodyText } from '../components/Screen';
import { PlaceholderText } from '../components/PlaceholderText';
import { Icon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';

/**
 * Preview sheet; answers the waiting question exactly once ("Senden" = true, anything else = false).
 * @param props Text as sent and the answer callback.
 */
export const AiPreviewSheet = ({ text, resolve }: { text: string; resolve: (ok: boolean) => void }) => {
  const c = useTheme();
  const close = useApp((s) => s.closeSheet);
  const answered = useRef(false);

  /** Closes the sheet and passes the answer on. */
  const answer = (ok: boolean) => {
    if (answered.current) return;
    answered.current = true;
    close();
    resolve(ok);
  };

  return (
    <BottomSheet title="So geht dein Brief an die KI" fuxi="help" onClose={() => answer(false)} testID="sheet-aiPreview">
      <View style={styles.lead}>
        <Icon name="shield" color={c.accentText} />
        <View style={styles.leadText}>
          <BodyText muted>Die orange markierten Stellen hat Fuxpost auf deinem Handy ersetzt. Die echten Werte verlassen das Gerät nicht und werden danach wieder eingesetzt.</BodyText>
        </View>
      </View>
      <View style={[styles.box, { backgroundColor: c.card, borderColor: c.border }]}>
        <PlaceholderText text={text} />
      </View>
      <BodyText muted>Diese Vorschau siehst du nur beim ersten Brief.</BodyText>
      <Button label="Senden" icon="send" onPress={() => answer(true)} />
      <Button label="Nicht senden" variant="ghost" onPress={() => answer(false)} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  lead: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  leadText: { flex: 1 },
  box: { borderWidth: 1, borderRadius: 14, padding: 14 },
});
