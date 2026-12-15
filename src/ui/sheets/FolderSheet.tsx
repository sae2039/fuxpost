/** @file FolderSheet.tsx — Folder question after a scan: "Vorschlag: X – stimmt das?", standard and own folders, new folder; the choice is learned per sender (spec A1, K5). */
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { RevealTextInput } from '../components/RevealTextInput';
import { useApp } from '../../state/AppContext';
import { STANDARD_FOLDERS } from '../../domain/folders';
import { assignFolder } from '../../services/letterActions';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { BodyText } from '../components/Screen';
import { folderIcon } from '../icons/Icon';
import { useTheme } from '../theme/useTheme';
import { TYPE } from '../theme/tokens';
import { useLetter } from '../hooks';
import { useFolderLabel, useT } from '../i18n';

/**
 * Folder sheet.
 * @param props Letter id.
 */
export const FolderSheet = ({ letterId }: { letterId: string }) => {
  const c = useTheme();
  const t = useT();
  const folderLabel = useFolderLabel();
  const letter = useLetter(letterId);
  const customFolders = useApp((s) => s.settings.customFolders);
  const run = useApp((s) => s.run);
  const close = useApp((s) => s.closeSheet);
  const [newFolder, setNewFolder] = useState('');
  if (!letter) return null;

  /**
   * Files the letter and remembers the folder for the sender.
   * @param folder Chosen folder.
   */
  const choose = async (folder: string) => {
    if (!folder.trim()) return;
    close();
    await run((d) => assignFolder(d, letterId, folder), `Abgelegt in „${folder.trim()}“ – merkt sich Fuxi für diesen Absender`);
  };

  return (
    <BottomSheet title={t('folders.title')} fuxi="sort" onClose={close} testID="sheet-folder">
      <BodyText>{t('folders.suggest', { name: folderLabel(letter.folder) })}</BodyText>
      <Button label={t('folders.yes')} icon="check" onPress={() => void choose(letter.folder)} />
      <View style={styles.chips}>
        {[...STANDARD_FOLDERS, ...customFolders].filter((f) => f !== letter.folder).map((f) => (
          <Chip key={f} label={folderLabel(f)} icon={folderIcon(f)} onPress={() => void choose(f)} />
        ))}
      </View>
      <RevealTextInput
        value={newFolder}
        onChangeText={setNewFolder}
        placeholder={t('folders.new')}
        placeholderTextColor={c.muted}
        accessibilityLabel={t('folders.new')}
        style={[styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.card }]}
      />
      <Button label={t('folders.create')} variant="secondary" icon="plus" disabled={!newFolder.trim()} onPress={() => void choose(newFolder)} />
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, fontSize: TYPE.body },
});
