/** @file SheetHost.tsx — Renders the one open bottom sheet from the store, so any screen can open any sheet. */
import React from 'react';
import { useApp } from '../../state/AppContext';
import { ImportSheet } from './ImportSheet';
import { NotificationsSheet } from './NotificationsSheet';
import { FolderSheet } from './FolderSheet';
import { EditFactsSheet } from './EditFactsSheet';
import { OriginalSheet } from './OriginalSheet';
import { EditDetailsSheet } from './EditDetailsSheet';
import { RemindSheet } from './RemindSheet';
import { DoneSheet } from './DoneSheet';
import { AdvertisingSheet } from './AdvertisingSheet';
import { SenderSheet } from './SenderSheet';
import { SendSheet } from './SendSheet';
import { SignatureSheet } from './SignatureSheet';
import { SenderProfileSheet } from './SenderProfileSheet';
import { BackupPasswordSheet } from './BackupPasswordSheet';
import { AiPreviewSheet } from './AiPreviewSheet';

/**
 * Shows the sheet named in the store, or nothing.
 */
export const SheetHost = () => {
  const sheet = useApp((s) => s.sheet);
  if (!sheet) return null;
  switch (sheet.kind) {
    case 'import': return <ImportSheet />;
    case 'notifications': return <NotificationsSheet />;
    case 'folder': return <FolderSheet letterId={sheet.letterId} />;
    case 'editFacts': return <EditFactsSheet letterId={sheet.letterId} />;
    case 'original': return <OriginalSheet letterId={sheet.letterId} />;
    case 'remind': return <RemindSheet letterId={sheet.letterId} />;
    case 'done': return <DoneSheet letterId={sheet.letterId} />;
    case 'advertising': return <AdvertisingSheet letterId={sheet.letterId} />;
    case 'sender': return <SenderSheet senderId={sheet.senderId} />;
    case 'send': return <SendSheet outgoing={sheet.outgoing} layout={sheet.layout} onSent={sheet.onSent} />;
    case 'editDetails': return <EditDetailsSheet letterId={sheet.letterId} />;
    case 'signature': return <SignatureSheet />;
    case 'senderProfile': return <SenderProfileSheet onDone={sheet.onDone} />;
    case 'backupPassword': return <BackupPasswordSheet config={sheet.config} />;
    case 'aiPreview': return <AiPreviewSheet text={sheet.text} resolve={sheet.resolve} />;
    default: {
      const unreachable: never = sheet;
      return unreachable;
    }
  }
};
