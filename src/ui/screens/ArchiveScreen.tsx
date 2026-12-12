/** @file ArchiveScreen.tsx — Archive: literal full-text search with snippets, combinable quick filters, folder chips incl. "Gesendet" (spec A4–A6, S5). */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { searchLetters, applyFilters, type ArchiveFilters } from '../../domain/search';
import { STANDARD_FOLDERS, SENT_FOLDER } from '../../domain/folders';
import { calcTrafficLight } from '../../domain/trafficLight';
import { formatGerman, parseIsoDate } from '../../domain/dates';
import { Screen } from '../components/Screen';
import { Chip } from '../components/Chip';
import { TrafficDot } from '../components/TrafficLightChip';
import { Icon, folderIcon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useNow } from '../hooks';
import { SEND_WAY_LABEL } from '../../services/sendService';
import { useRootNavigation } from '../navigation/rootNavigation';

const ALL = 'Alle';
const NO_FILTERS: ArchiveFilters = { openOnly: false, withDue: false, withAmount: false, urgent: false };
const FILTER_LABEL: Record<keyof ArchiveFilters, string> = { openOnly: 'Offen', withDue: 'Mit Frist', withAmount: 'Mit Betrag', urgent: 'Dringend (Rot)' };

/**
 * Archive tab.
 */
export const ArchiveScreen = () => {
  const c = useTheme();
  const today = useNow();
  const nav = useRootNavigation();
  const letters = useApp((s) => s.letters);
  const senders = useApp((s) => s.senders);
  const customFolders = useApp((s) => s.settings.customFolders);
  const sent = useApp((s) => s.sent);
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState(ALL);
  const [filters, setFilters] = useState<ArchiveFilters>(NO_FILTERS);
  const folders = [ALL, ...STANDARD_FOLDERS, ...customFolders, SENT_FOLDER];

  const results = useMemo(() => {
    const inFolder = folder === ALL ? letters : letters.filter((l) => l.folder === folder);
    const filtered = applyFilters(inFolder, filters, today);
    const byId = new Map(filtered.map((l) => [l.id, l]));
    return searchLetters(filtered, senders, query)
      .map((h) => ({ hit: h, letter: byId.get(h.letterId) }))
      .filter((r): r is { hit: typeof r.hit; letter: NonNullable<typeof r.letter> } => r.letter !== undefined)
      .sort((a, b) => b.letter.receivedOn.localeCompare(a.letter.receivedOn));
  }, [letters, senders, query, folder, filters, today.getTime()]);

  const sentRows = folder === SENT_FOLDER && !Object.values(filters).some(Boolean)
    ? sent.filter((d) => !query.trim() || `${d.subject} ${d.to} ${d.body}`.toLowerCase().includes(query.trim().toLowerCase()))
    : [];
  const senderName = (id: string) => senders.find((s) => s.id === id)?.name ?? 'Unbekannter Absender';

  return (
    <Screen testID="screen-archive">
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>Archiv</Text>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.border }]}>
        <Icon name="search" color={c.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Suchen in allen Briefen …"
          placeholderTextColor={c.muted}
          accessibilityLabel="Suche"
          style={[styles.input, { color: c.text }]}
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {folders.map((f) => (
          <Chip key={f} label={f} icon={folderIcon(f)} selected={folder === f} accessibilityLabel={`Ordner ${f}`} onPress={() => setFolder(f)} />
        ))}
      </ScrollView>
      <View style={styles.wrap}>
        {(Object.keys(FILTER_LABEL) as (keyof ArchiveFilters)[]).map((k) => (
          <Chip key={k} label={FILTER_LABEL[k]} selected={filters[k]} onPress={() => setFilters({ ...filters, [k]: !filters[k] })} />
        ))}
      </View>
      <Text style={[styles.count, { color: c.muted }]}>{`${results.length + sentRows.length} Treffer`}</Text>
      {sentRows.map((d) => (
        <Pressable key={d.id} onPress={() => { if (d.letterId) nav.openLetter(d.letterId); }} accessibilityRole="button" style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
          <Icon name="send" color={c.accentText} />
          <View style={styles.rowTexts}>
            <Text style={[styles.rowTitle, { color: c.text }]}>{d.subject}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{`An ${d.to} · ${formatGerman(new Date(d.sentAt))} · ${SEND_WAY_LABEL[d.way]}`}</Text>
          </View>
        </Pressable>
      ))}
      {results.map(({ hit, letter }) => (
        <Pressable key={letter.id} onPress={() => nav.openLetter(letter.id)} accessibilityRole="button" style={[styles.row, { backgroundColor: c.card, borderColor: c.border }]}>
          <TrafficDot light={calcTrafficLight(letter, today)} />
          <View style={styles.rowTexts}>
            <Text style={[styles.rowTitle, { color: c.text }]}>{letter.title}</Text>
            <Text style={[styles.small, { color: c.muted }]}>{`${senderName(letter.senderId)} · ${formatGerman(parseIsoDate(letter.receivedOn))} · ${letter.status === 'done' ? 'erledigt' : letter.folder}`}</Text>
            {hit.snippet ? <Text style={[styles.small, { color: c.text }]}>{`Im Original: ${hit.snippet}`}</Text> : null}
          </View>
        </Pressable>
      ))}
      {results.length + sentRows.length === 0 ? <Text style={[styles.small, { color: c.muted }]}>Nichts gefunden. Probier ein anderes Wort.</Text> : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  title: { fontSize: TYPE.title, fontWeight: '800' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, minHeight: 48 },
  input: { flex: 1, fontSize: TYPE.body },
  chips: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  count: { fontSize: TYPE.small, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, borderWidth: 1, padding: 14 },
  rowTexts: { flex: 1, gap: 2 },
  rowTitle: { fontSize: TYPE.body, fontWeight: '700' },
  small: { fontSize: TYPE.small },
});
