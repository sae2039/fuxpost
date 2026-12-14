/** @file ScreenHeader.tsx — The one header of every page: big title on tab pages, back button and title on stacked pages, optional element on the right. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { Icon } from '../icons/Icon';
import { Fuxi } from '../icons/Fuxi';
import type { FuxiMood } from '../icons/fuxiArt';
import { useT } from '../i18n';

/**
 * Page header.
 * @param props Title, back action (stacked pages only), right-hand element.
 */
export const ScreenHeader = ({ title, onBack, right, fuxi }: { title: string; onBack?: () => void; right?: React.ReactNode; fuxi?: FuxiMood }) => {
  const c = useTheme();
  const t = useT();
  return (
    <View testID="screen-header" style={[styles.bar, onBack ? null : styles.tabBar]}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel={t('common.back')} style={[styles.back, { backgroundColor: c.card, borderColor: c.border }]}>
          <Icon name="back" color={c.text} />
        </Pressable>
      ) : null}
      <Text accessibilityRole="header" numberOfLines={2} style={[onBack ? styles.title : styles.bigTitle, { color: c.text }]}>{title}</Text>
      {fuxi ? <Fuxi mood={fuxi} size={44} /> : null}
      {right}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  tabBar: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 17, fontWeight: '800' },
  bigTitle: { flex: 1, fontSize: TYPE.title, fontWeight: '800' },
});
