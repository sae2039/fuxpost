/** @file PlaceholderText.tsx — Shows text that goes to the AI; placeholders like [IBAN_1] stand out as orange markers. */
import React from 'react';
import { Text, StyleSheet } from 'react-native';
import { PLACEHOLDER_PATTERN } from '../../domain/redaction';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/** Splits the text and keeps the placeholders as their own parts. */
const SPLIT = new RegExp(`(${PLACEHOLDER_PATTERN.source})`);

/**
 * Text with highlighted placeholders.
 * @param props text as it is sent.
 */
export const PlaceholderText = ({ text }: { text: string }) => {
  const c = useTheme();
  // split() with a capture group puts every placeholder at an odd index.
  const parts = text.split(SPLIT);
  return (
    <Text style={[styles.text, { color: c.text }]}>
      {parts.map((p, i) => (i % 2 === 1
        ? <Text key={i} style={[styles.mark, { backgroundColor: c.tint, color: c.tintText }]}>{p}</Text>
        : p))}
    </Text>
  );
};

const styles = StyleSheet.create({
  text: { fontSize: TYPE.small, lineHeight: 22 },
  mark: { fontWeight: '800' },
});
