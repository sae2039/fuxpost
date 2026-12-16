/** @file BottomSheet.tsx — Modal sheet sliding up from the bottom with title, close button and scrollable content. */
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { Icon } from '../icons/Icon';
import { TYPE } from '../theme/tokens';
import { Fuxi } from '../icons/Fuxi';
import type { FuxiMood } from '../icons/fuxiArt';
import { useDirection, useT } from '../i18n';
import { KeyboardContext, useKeyboardLayout } from '../keyboard';

/**
 * Shows content in a bottom sheet; tapping the backdrop or the close button closes it.
 * @param props Title, close action, test id and children.
 */
export const BottomSheet = ({ title, onClose, testID, fuxi, children }: { title: string; onClose: () => void; testID?: string; fuxi?: FuxiMood; children: React.ReactNode }) => {
  const c = useTheme();
  const t = useT();
  const direction = useDirection();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardLayout();
  const windowHeight = useWindowDimensions().height;
  const maxHeight = Math.min(windowHeight * 0.88, windowHeight - keyboard.overlap - 16);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View ref={keyboard.rootRef} style={[styles.root, { direction }]}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={t('common.close')} accessibilityRole="button" />
        <View testID={testID} style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + 16, marginBottom: keyboard.overlap, maxHeight }]}>
          <View style={styles.header}>
            {fuxi ? <Fuxi mood={fuxi} size={48} /> : null}
            <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">{title}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.closeSheet')} style={styles.close}>
              <Icon name="close" color={c.text} />
            </Pressable>
          </View>
          <KeyboardContext.Provider value={keyboard.context}>
            <ScrollView ref={keyboard.scrollRef} onLayout={keyboard.onScrollLayout} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          </KeyboardContext.Provider>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(16,20,31,0.45)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%', paddingTop: 12 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 8 },
  title: { flex: 1, fontSize: TYPE.section, fontWeight: '800' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: 20, gap: 12, paddingBottom: 8 },
});
