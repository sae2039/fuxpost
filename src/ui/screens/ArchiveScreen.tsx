/** @file ArchiveScreen.tsx — Archive: literal full-text search with snippets, combinable quick filters, folder chips incl. "Gesendet"; "Alle" also lists sent letters (spec A4–A6, S5, K3, K4). */
import React, { useMemo, useState } from 'react';
import { ScrollView, TextInput, View, StyleSheet } from 'react-native';
import { useApp } from '../../state/AppContext';
import { searchLetters, applyFilters, type ArchiveFilters } from '../../domain/search';
import { STANDARD_FOLDERS, SENT_FOLDER } from '../../domain/folders';
import { calcTrafficLight } from '../../domain/trafficLight';
import { formatGerman, parseIsoDate } from '../../domain/dates';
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

/**
 * Archive tab.
 */
export const ArchiveScreen = () => {
  const c = useTheme();
  const t = useT();
  const folderLabel = useFolderLabel();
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

  const showSent = (folder === SENT_FOLDER || folder === ALL) && !Object.values(filters).some(Boolean);
  const sentRows = showSent
    ? sent.filter((d) => !query.trim() || `${d.subject} ${d.to} ${d.body}`.toLowerCase().includes(query.trim().toLowerCase()))
    : [];
  const senderName = (id: string) => senders.find((s) => s.id === id)?.name ?? t('common.unknownSender');
  const label = (f: string) => (f === ALL ? t('archive.all') : folderLabel(f));

  return (
    <Screen testID="screen-archive" title={t('tab.archive')}>
      <View style={[styles.search, { backgroundColor: c.card, borderColor: c.border }]}>
        <Icon name="search" color={c.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('archive.search')}
          placeholderTextColor={c.muted}
          accessibilityLabel={t('archive.searchLabel')}
          style={[styles.input, { color: c.text }]}
        />
      </View>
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
      <SmallText>{t('archive.hits', { n: results.length + sentRows.length })}</SmallText>
      {sentRows.map((d) => (
        <ListRow
          key={d.id}
          icon="send"
          title={d.subject}
          subtitle={`${t('archive.sentTo', { to: d.to })} · ${formatGerman(new Date(d.sentAt))} · ${SEND_WAY_LABEL[d.way]}`}
          onPress={() => nav.openSentLetter(d.id)}
        />
      ))}
      {results.map(({ hit, letter }) => (
        <ListRow
          key={letter.id}
          leading={<TrafficDot light={calcTrafficLight(letter, today)} />}
          title={letter.title}
          subtitle={`${senderName(letter.senderId)} · ${formatGerman(parseIsoDate(letter.receivedOn))} · ${letter.status === 'done' ? t('archive.done') : folderLabel(letter.folder)}`}
          detail={hit.snippet ? t('archive.inOriginal', { snippet: hit.snippet }) : undefined}
          onPress={() => nav.openLetter(letter.id)}
        />
      ))}
      {results.length + sentRows.length === 0 ? <SmallText>{t('archive.none')}</SmallText> : null}
    </Screen>
  );
};

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, minHeight: 48 },
  input: { flex: 1, fontSize: TYPE.body },
  chips: { gap: 8 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
