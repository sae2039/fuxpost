/** @file ArchiveSearchScreen.tsx — Shown while a backup is restored: Fuxi searches the archive (a swaying fox), no word list. */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Fuxi } from '../icons/Fuxi';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useDirection, useT } from '../i18n';

/**
 * Calm waiting page with the swaying fox and one line of text.
 */
export const ArchiveSearchScreen = () => {
  const c = useTheme();
  const t = useT();
  const insets = useSafeAreaInsets();
  const direction = useDirection();
  const sway = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(sway, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(sway, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [sway]);

  const rotate = sway.interpolate({ inputRange: [0, 1], outputRange: ['-8deg', '8deg'] });
  return (
    <View testID="screen-archive-search" accessibilityLiveRegion="polite" style={[styles.page, { backgroundColor: c.bg, paddingTop: insets.top, direction }]}>
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Fuxi mood="archive" size={168} />
      </Animated.View>
      <Text style={[styles.text, { color: c.text }]}>{t('restore.searching')}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 28 },
  text: { fontSize: TYPE.title, fontWeight: '800', textAlign: 'center' },
});
