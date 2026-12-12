/** @file NewLetterScreen.tsx — New letter: describe the matter, the template is detected, then up to three short fields (spec W4, W5, K8). */
import React, { useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { detectTemplate, NEW_TEMPLATE_FIELDS, NEW_TEMPLATE_LABEL, NEUTRALITY_NOTE, type NewTemplate } from '../../domain/templates';
import type { RootStackParamList } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useOpenEditor } from '../hooks';

const EXAMPLES = ['Handyvertrag kündigen', 'Vermieter: Heizung kaputt', 'Neue Adresse mitteilen', 'Vollmacht zum Abholen', 'Fristwahrender Widerspruch'];

type Props = NativeStackScreenProps<RootStackParamList, 'NewLetter'>;

/**
 * Builds the initial field values of a template.
 * @param t Template.
 */
const defaultsOf = (t: NewTemplate): Record<string, string> => Object.fromEntries(NEW_TEMPLATE_FIELDS[t].map((f) => [f.id, f.defaultValue]));

/**
 * New-letter screen.
 * @param props Optional template chosen in the write tab.
 */
export const NewLetterScreen = ({ route, navigation }: Props) => {
  const c = useTheme();
  const openEditor = useOpenEditor();
  const preset = route.params.template ?? null;
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<NewTemplate | null>(preset);
  const [answers, setAnswers] = useState<Record<string, string>>(preset ? defaultsOf(preset) : {});

  /** Detects the template from the description and shows its fields. */
  const next = () => {
    const t = detectTemplate(description);
    setTemplate(t);
    setAnswers(defaultsOf(t));
  };

  /** Goes back from the fields to the description, or leaves the screen. */
  const back = () => {
    if (template && !preset) { setTemplate(null); return; }
    navigation.goBack();
  };

  return (
    <Screen testID="screen-new-letter" header={<ScreenHeader title="Neuer Brief" onBack={back} />}>
      {!template ? (
        <>
          <TextField label="Was möchtest du schreiben?" value={description} onChangeText={setDescription} multiline placeholder="z. B. Handyvertrag kündigen oder Heizung kaputt" />
          <Text style={[styles.small, { color: c.muted }]}>Schnell-Beispiele</Text>
          <View style={styles.chips}>
            {EXAMPLES.map((ex) => <Chip key={ex} label={ex} selected={description === ex} onPress={() => setDescription(ex)} />)}
          </View>
          <Button label="Weiter" disabled={!description.trim()} onPress={next} />
        </>
      ) : (
        <>
          <Text style={[styles.accent, { color: c.accentText }]}>{`Vorlage erkannt: ${NEW_TEMPLATE_LABEL[template]}`}</Text>
          <Text style={[styles.title, { color: c.text }]}>{`Noch ${NEW_TEMPLATE_FIELDS[template].length} kurze Angaben`}</Text>
          {NEW_TEMPLATE_FIELDS[template].map((f) => (
            <TextField key={f.id} label={f.label} value={answers[f.id] ?? ''} onChangeText={(v) => setAnswers({ ...answers, [f.id]: v })} />
          ))}
          <Button label="Brief schreiben lassen" icon="write" onPress={() => openEditor({ kind: 'new', template, description, answers })} />
          <Text style={[styles.small, { color: c.muted }]}>{NEUTRALITY_NOTE}</Text>
        </>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  small: { fontSize: TYPE.small },
  accent: { fontSize: TYPE.small, fontWeight: '800' },
  title: { fontSize: 20, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
