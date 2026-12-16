/** @file WriteScreen.tsx — "Schreiben" tab: new letter, replies to all open letters, the six templates and the neutrality note (spec S7, W5). */
import React, { useMemo } from 'react';
import { useApp } from '../../state/AppContext';
import { deleteWorkDraft } from '../../services/workDrafts';
import { DeleteButton } from '../components/DeleteButton';
import { useOpenEditor } from '../hooks';
import { formatGerman } from '../../domain/dates';
import { sortTodo } from '../../domain/todaySort';
import { START_TEMPLATES, NEW_TEMPLATE_KEY, NEUTRALITY_KEY } from '../../domain/templates';
import { Screen, SectionTitle, SmallText } from '../components/Screen';
import { Button } from '../components/Button';
import { ListRow } from '../components/ListRow';
import { Tile, TileGrid } from '../components/Tile';
import { useLetterData } from '../hooks';
import { useRootNavigation } from '../navigation/rootNavigation';
import { useT } from '../i18n';

/**
 * Write tab.
 */
export const WriteScreen = () => {
  const t = useT();
  const { today, letters, senders } = useLetterData();
  const nav = useRootNavigation();
  const workDrafts = useApp((s) => s.workDrafts);
  const run = useApp((s) => s.run);
  const openEditor = useOpenEditor();
  const open = useMemo(() => sortTodo(letters, today).filter((l) => l.status !== 'waiting_for_connection'), [letters, today.getTime()]);

  return (
    <Screen testID="screen-write" title={t('tab.write')} fuxi="reply">
      <Button label={t('write.new')} icon="plus" onPress={() => nav.openNewLetter()} />

      {workDrafts.length > 0 ? <SectionTitle>{t('write.myDrafts')}</SectionTitle> : null}
      {workDrafts.map((d) => (
        <React.Fragment key={d.id}>
          <ListRow icon="write" title={d.content.subject || t('draft.noSubject')} subtitle={t('draft.changedOn', { date: formatGerman(new Date(d.updatedAt)) })} onPress={() => openEditor(d.source, d.id)} />
          <DeleteButton
            label={t('draft.delete')}
            accessibilityLabel={t('draft.deleteNamed', { subject: d.content.subject || t('draft.noSubject') })}
            question={t('draft.deleteQ')}
            onConfirm={() => void run((x) => deleteWorkDraft(x, d.id))}
          />
        </React.Fragment>
      ))}

      <SectionTitle>{t('write.reply')}</SectionTitle>
      {open.length === 0 ? <SmallText>{t('write.noOpen')}</SmallText> : null}
      {open.map((l) => (
        <ListRow key={l.id} title={l.title} subtitle={senders.find((s) => s.id === l.senderId)?.name ?? t('common.unknownSender')} onPress={() => nav.openReply(l.id)} />
      ))}

      <SectionTitle>{t('write.templates')}</SectionTitle>
      <TileGrid>
        {START_TEMPLATES.map((tpl) => <Tile key={tpl} icon="fileText" label={t(NEW_TEMPLATE_KEY[tpl])} onPress={() => nav.openNewLetter(tpl)} />)}
      </TileGrid>
      <SmallText>{t(NEUTRALITY_KEY)}</SmallText>
    </Screen>
  );
};
