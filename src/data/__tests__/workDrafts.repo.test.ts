/** @file workDrafts.repo.test.ts — Tests the stored work drafts and the removal of letters with their replies (K3, K4, K5, A5). */
import { openSqlJsDatabase } from '../testing/sqlJsDatabase';
import { migrate } from '../migrations';
import { LetterRepository, type WorkDraft, type SentDraft } from '../letterRepository';
import { makeLetter } from '../../domain/__tests__/fixtures';

const setup = async () => {
  const db = await openSqlJsDatabase();
  await migrate(db);
  return new LetterRepository(db);
};
const work = (id: string, letterId: string | null, updatedAt: string): WorkDraft => ({
  id, letterId, content: { to: 'Frau A\nStraße 1\n12345 Ort', subject: 'S', body: 'B' }, layout: 'modern', source: { kind: 'ai', draft: { to: '', subject: '', body: '' } }, updatedAt,
});
const sent = (id: string, letterId: string | null): SentDraft => ({ id, letterId, way: 'pdf', to: 'X', subject: 'Y', body: 'Z', sentAt: '2026-11-16T09:00:00.000Z', layout: 'din5008' });

describe('work drafts', () => {
  it('work_drafts_roundtrip', async () => {
    const repo = await setup();
    await repo.saveWorkDraft(work('w1', null, '2026-11-15T09:00:00.000Z'));
    await repo.saveWorkDraft(work('w2', 'l1', '2026-11-16T09:00:00.000Z'));
    expect(await repo.getWorkDraft('w1')).toEqual(work('w1', null, '2026-11-15T09:00:00.000Z'));
    expect((await repo.listWorkDrafts()).map((d) => d.id)).toEqual(['w2', 'w1']);
    await repo.deleteWorkDraft('w1');
    expect(await repo.getWorkDraft('w1')).toBeNull();
  });
  it('wipeAll_leert_entwuerfe', async () => {
    const repo = await setup();
    await repo.saveWorkDraft(work('w1', null, '2026-11-15T09:00:00.000Z'));
    await repo.wipeAll();
    expect(await repo.listWorkDrafts()).toEqual([]);
  });
  it('deleteSentDraft_einzeln', async () => {
    const repo = await setup();
    await repo.saveSentDraft(sent('d1', null));
    await repo.saveSentDraft(sent('d2', null));
    await repo.deleteSentDraft('d1');
    expect((await repo.listSentDrafts()).map((d) => d.id)).toEqual(['d2']);
  });
  it('deleteLetter_entfernt_antworten_und_entwuerfe_nur_dieses_briefs', async () => {
    const repo = await setup();
    await repo.saveLetter(makeLetter({ id: 'a' }));
    await repo.saveLetter(makeLetter({ id: 'b' }));
    await repo.savePage({ id: 'pa', letterId: 'a', number: 1, imagePath: 'a.jpg', ocrConfidence: 1 });
    await repo.savePage({ id: 'pb', letterId: 'b', number: 1, imagePath: 'b.jpg', ocrConfidence: 1 });
    await repo.saveSentDraft(sent('da', 'a'));
    await repo.saveSentDraft(sent('db', 'b'));
    await repo.saveWorkDraft(work('wa', 'a', '2026-11-15T09:00:00.000Z'));
    await repo.saveWorkDraft(work('wb', 'b', '2026-11-15T09:00:00.000Z'));
    await repo.deleteLetter('a');
    expect((await repo.listLetters()).map((l) => l.id)).toEqual(['b']);
    expect((await repo.listAllPages()).map((p) => p.id)).toEqual(['pb']);
    expect((await repo.listSentDrafts()).map((d) => d.id)).toEqual(['db']);
    expect((await repo.listWorkDrafts()).map((d) => d.id)).toEqual(['wb']);
  });
});
