/** @file ArchiveScreen.tsx — Archive: literal full-text search with snippets, combinable quick filters, folder chips incl. "Gesendet"; "Alle" also lists sent letters (spec A4–A6, S5, K3, K4). */
import React, { useMemo, useState } from 'react';
import { ScrollView, View, StyleSheet } from 'react-native';
import { RevealTextInput } from '../components/RevealTextInput';
import { useApp } from '../../state/AppContext';
import { searchLetters, applyFilters, type ArchiveFilters } from '../../domain/search';
import { STANDARD_FOLDERS, SENT_FOLDER } from '../../domain/folders';
import { calcTrafficLight } from '../../domain/trafficLight';
import { formatGerman, parseIsoDate } from '../../domain/dates';
import type { Letter } from '../../domain/types';
import type { SentDraft } from '../../data/letterRepository';
import { Screen, SmallText } from '../components/Screen';
import { Chip } from '../components/Chip';
import { ListRow } from '../components/ListRow';
import { TrafficDot } from '../components/TrafficLightChip';
import { Icon, folderIcon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useNow } from '../hooks';
import { SEND_WAY_LABEL } from '../../services/sendService';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useFolderLabel, useT } from '../i18n';
import type { MessageKey } from '../../i18n/translate';

const ALL = 'Alle';
const NO_FILTERS: ArchiveFilters = { openOnly: false, withDue: false, withAmount: false, urgent: false };
const FILTER_LABEL: Record<keyof ArchiveFilters, MessageKey> = { openOnly: 'archive.openOnly', withDue: 'archive.withDue', withAmount: 'archive.withAmount', urgent: 'archive.urgent' };

type Result = { hit: ReturnType<typeof searchLetters>[number]; letter: Letter };

/**
 * Letters and sent letters matching folder, filters and search text; newest letters first.
 * @param query Search text. @param folder Chosen folder chip. @param filters Quick filters. @param today Today.
 */
const useArchiveResults = (query: string, folder: string, filters: ArchiveFilters, today: Date) => {
  const letters = useApp((s) => s.letters);
  const senders = useApp((s) => s.senders);
  const sent = useApp((s) => s.sent);

  const results = useMemo(() => {
    const inFolder = folder === ALL ? letters : letters.filter((l) => l.folder === folder);
    const filtered = applyFilters(inFolder, filters, today);
    const byId = new Map(filtered.map((l) => [l.id, l]));
    return searchLetters(filtered, senders, query)
      .map((h) => ({ hit: h, letter: byId.get(h.letterId) }))
      .filter((r): r is Result => r.letter !== undefined)
      .sort((a, b) => b.letter.receivedOn.localeCompare(a.letter.receivedOn));
  }, [letters, senders, query, folder, filters, today.getTime()]);

  const showSent = (folder === SENT_FOLDER || folder === ALL) && !Object.values(filters).some(Boolean);
  const needle = query.trim().toLowerCase();
  const sentRows = showSent ? sent.filter((d) => `${d.subject} ${d.to} ${d.body}`.toLowerCase().includes(needle)) : [];
  return { results, sentRows };
};

/**
 * Search field of the archive.
 * @param props Text and change handler.
 */
const SearchField = ({ query, onChange }: { query: string; onChange: (q: string) => void }) => {
  const c = useTheme();
  const t = useT();
  return (
    <View style={[styles.search, { backgroundColor: c.card, borderColor: c.border }]}>
      <Icon name="search" color={c.muted} />
      <RevealTextInput
        value={query}
        onChangeText={onChange}
        placeholder={t('archive.search')}
        placeholderTextColor={c.muted}
        accessibilityLabel={t('archive.searchLabel')}
        style={[styles.input, { color: c.text }]}
      />
    </View>
  );
};

/**
 * Rows of sent letters; a tap opens the sent letter.
 * @param props Sent letters.
 */
const SentRows = ({ rows }: { rows: SentDraft[] }) => {
  const t = useT();
  const nav = useRootNavigation();
  return (
    <>
      {rows.map((d) => (
        <ListRow
          key={d.id}
          icon="send"
          title={d.subject}
          subtitle={`${t('archive.sentTo', { to: d.to.split('\n')[0] })} · ${formatGerman(new Date(d.sentAt))} · ${SEND_WAY_LABEL[d.way]}`}
          onPress={() => nav.openSentLetter(d.id)}
        />
      ))}
    </>
  );
};

/**
 * Rows of received letters with traffic light, sender, date, folder and search snippet.
 * @param props Results and today.
 */
const LetterRows = ({ results, today }: { results: Result[]; today: Date }) => {
  const t = useT();
  const nav = useRootNavigation();
  const folderLabel = useFolderLabel();
  const senders = useApp((s) => s.senders);
  const senderName = (id: string) => senders.find((s) => s.id === id)?.name ?? t('common.unknownSender');
  const place = (l: Letter) => (l.status === 'done' ? t('archive.done') : folderLabel(l.folder));
  return (
    <>
      {results.map(({ hit, letter }) => (
        <ListRow
          key={letter.id}
          leading={<TrafficDot light={calcTrafficLight(letter, today)} />}
          title={letter.title}
          subtitle={`${senderName(letter.senderId)} · ${formatGerman(parseIsoDate(letter.receivedOn))} · ${place(letter)}`}
          detail={hit.snippet ? t('archive.inOriginal', { snippet: hit.snippet }) : undefined}
          onPress={() => nav.openLetter(letter.id)}
        />
      ))}
    </>
  );
};

/**
 * Archive tab.
 */
export const ArchiveScreen = () => {
  const t = useT();
  const folderLabel = useFolderLabel();
  const today = useNow();
  const customFolders = useApp((s) => s.settings.customFolders);
  const [query, setQuery] = useState('');
  const [folder, setFolder] = useState(ALL);
  const [filters, setFilters] = useState<ArchiveFilters>(NO_FILTERS);
  const { results, sentRows } = useArchiveResults(query, folder, filters, today);
  const folders = [ALL, ...STANDARD_FOLDERS, ...customFolders, SENT_FOLDER];
  const label = (f: string) => (f === ALL ? t('archive.all') : folderLabel(f));
  const count = results.length + sentRows.length;

  return (
    <Screen testID="screen-archive" title={t('tab.archive')} fuxi="archive">
      <SearchField query={query} onChange={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {folders.map((f) => (
          <Chip key={f} label={label(f)} icon={folderIcon(f)} selected={folder === f} accessibilityLabel={t('archive.folder', { name: label(f) })} onPress={() => setFolder(f)} />
        ))}
      </ScrollView>
      <View style={styles.wrap}>
        {(Object.keys(FILTER_LABEL) as (keyof ArchiveFilters)[]).map((k) => (
          <Chip key={k} label={t(FILTER_LABEL[k])} selected={filters[k]} onPress={() => setFilters({ ...filters, [k]: !filters[k] })} />
        ))}
      </View>
      <SmallText>{t('archive.hits', { n: count })}</SmallText>
      <SentRows rows={sentRows} />
      <LetterRows results={results} today={today} />
      {count === 0 ? <SmallText>{t('archive.none')}</SmallText> : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, minHeight: 48 },
  input: { flex: 1, fontSize: TYPE.body },
  chips: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
