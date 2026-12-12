/** @file Button.tsx — Primary/secondary/ghost buttons and round icon buttons with 44-pt touch targets and accessibility state. */
import React from 'react';
import { Pressable, Text, View, StyleSheet } from 'react-native';
import { useTheme } from '../theme/useTheme';
import { Icon, type IconName } from '../icons/Icon';
import { MIN_TOUCH, TYPE } from '../theme/tokens';

/** Look of a button. */
export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  icon?: IconName;
  accessibilityLabel?: string;
  testID?: string;
  grow?: boolean;
};

/**
 * Text button; the visible label is also the accessibility label unless one is given.
 * @param props Label, action, variant, disabled state, optional icon.
 */
export const Button = ({ label, onPress, variant = 'primary', disabled = false, icon, accessibilityLabel, testID, grow }: ButtonProps) => {
  const c = useTheme();
  const bg = { primary: c.accent, secondary: c.tint, ghost: 'transparent', danger: c.traffic.red.bg }[variant];
  const fg = { primary: c.onAccent, secondary: c.tintText, ghost: c.text, danger: c.traffic.red.fg }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      testID={testID}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled ? 0.45 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, grow ? styles.grow : null]}
    >
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </Pressable>
  );
};

/**
 * Round button that shows only an icon; the label is read by screen readers.
 * @param props Icon, accessibility label, action, optional badge count.
 */
export const IconButton = ({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress: () => void; badge?: number }) => {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.iconButton, { backgroundColor: c.card, borderColor: c.border }]}>
      <Icon name={icon} size={22} color={c.text} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: c.accent }]}>
          <Text style={[styles.badgeText, { color: c.onAccent }]}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: { minHeight: MIN_TOUCH + 4, borderRadius: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  grow: { flex: 1 },
  label: { fontSize: TYPE.body, fontWeight: '700' },
  iconButton: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontSize: 11, fontWeight: '800' },
});
