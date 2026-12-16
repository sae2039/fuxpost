/** @file SignaturePad.tsx — Finger signature: records strokes, draws them as SVG and saves them as one path in the DIN 5008 coordinate box (spec P2). */
import React, { useState } from 'react';
import { View, StyleSheet, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../theme/useTheme';
import { Button } from './Button';
import { useT } from '../i18n';

/** Width and height of the signature box used by the DIN 5008 letter. */
export const SIGNATURE_BOX = { width: 310, height: 110 };

/** One stroke is a list of [x, y] points. */
type Stroke = [number, number][];

/**
 * Turns strokes into an SVG path ("M0.0 0.0 L10.0 5.0").
 * @param strokes Recorded strokes.
 */
export const strokesToPath = (strokes: Stroke[]): string =>
  strokes
    .filter((s) => s.length > 0)
    .map((s) => s.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '))
    .join(' ');

/**
 * Drawing area with "Löschen" and "Übernehmen".
 * @param props onSave receives the SVG path.
 */
export const SignaturePad = ({ onSave }: { onSave: (path: string) => void }) => {
  const c = useTheme();
  const t = useT();
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [width, setWidth] = useState(0);
  const scale = width > 0 ? SIGNATURE_BOX.width / width : 1;

  /**
   * Converts a touch to box coordinates.
   * @param e Touch event.
   */
  const point = (e: GestureResponderEvent): [number, number] => [e.nativeEvent.locationX * scale, e.nativeEvent.locationY * scale];

  return (
    <View style={styles.wrap}>
      <View
        testID="signature-pad"
        accessibilityLabel={t('sig.field')}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => { const p = point(e); setStrokes((s) => [...s, [p]]); }}
        onResponderMove={(e) => { const p = point(e); setStrokes((s) => [...s.slice(0, -1), [...(s[s.length - 1] ?? []), p]]); }}
        style={[styles.pad, { borderColor: c.border }]}
      >
        <Svg width="100%" height="100%" viewBox={`0 0 ${SIGNATURE_BOX.width} ${SIGNATURE_BOX.height}`}>
          <Path d={strokesToPath(strokes)} fill="none" stroke="#1F2A44" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <View style={styles.buttons}>
        <Button grow label={t('common.delete')} variant="ghost" icon="trash" onPress={() => setStrokes([])} />
        <Button grow label={t('common.apply')} icon="check" disabled={strokes.length === 0} onPress={() => onSave(strokesToPath(strokes))} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  pad: { width: '100%', aspectRatio: SIGNATURE_BOX.width / SIGNATURE_BOX.height, borderWidth: 1.5, borderStyle: 'dashed', borderRadius: 12, backgroundColor: '#FFFFFF' },
  buttons: { flexDirection: 'row', gap: 10 },
});
