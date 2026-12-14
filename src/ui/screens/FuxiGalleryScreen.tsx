/** @file FuxiGalleryScreen.tsx — Gallery of all 15 Fuxi drawings (5 poses × 3 looks); every one can be copied as SVG text or saved as an .svg file. */
import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useApp } from '../../state/AppContext';
import type { RootStackParamList } from '../navigation/types';
import { Screen, Card, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { Fuxi } from '../icons/Fuxi';
import { FUXI_GALLERY, type GalleryItem } from '../icons/fuxiArt';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';

/**
 * One gallery card: preview, name and the two export buttons.
 * @param props The drawing.
 */
const GalleryCard = ({ item }: { item: GalleryItem }) => {
  const c = useTheme();
  const run = useApp((s) => s.run);
  return (
    <Card style={styles.card} testID={`gallery-${item.id}`}>
      <View style={styles.preview}><Fuxi mood={item.mood} look={item.look} size={112} /></View>
      <Text style={[styles.name, { color: c.text }]}>{item.title}</Text>
      <Button label="SVG kopieren" variant="secondary" accessibilityLabel={`${item.title}: SVG kopieren`} onPress={() => void run((d) => d.output.copyText(item.svg), 'SVG kopiert')} />
      <Button label=".svg speichern" variant="ghost" accessibilityLabel={`${item.title}: als .svg-Datei speichern`} onPress={() => void run((d) => d.output.saveSvg(item.id, item.svg))} />
    </Card>
  );
};

/**
 * The gallery page, opened from the profile tab.
 * @param props navigation.
 */
export const FuxiGalleryScreen = ({ navigation }: NativeStackScreenProps<RootStackParamList, 'FuxiGallery'>) => (
  <Screen testID="screen-fuxi-gallery" title="Fuxi-Galerie" onBack={() => navigation.goBack()} fuxi="appicon">
    <BodyText muted>Fuxi, der Baby-Fuchs-Postbote: 15 Posen für die Bereiche der App. Kopiere den SVG-Text oder speichere die Datei.</BodyText>
    <View style={styles.grid}>
      {FUXI_GALLERY.map((item) => <GalleryCard key={item.id} item={item} />)}
    </View>
  </Screen>
);

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { flexGrow: 1, flexBasis: '45%', alignItems: 'stretch' },
  preview: { alignItems: 'center' },
  name: { fontSize: TYPE.body, fontWeight: '800', textAlign: 'center' },
});
