/** @file letterDeletion.test.ts — Deleting a letter with replies and images, and changing title, sender and todo (K3, K4, A2, K9). */
import { decodeEvent } from '../../domain/eventText';
import { deleteLetter, editLetterDetails } from '../letterActions';
import { setReminders } from '../reminderService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter({ id: 'a' }));
  await deps.repo.saveLetter(makeLetter({ id: 'b' }));
  for (const id of ['a', 'b']) await deps.repo.savePage({ id: `p${id}`, letterId: id, number: 1, imagePath: `file://${id}.jpg`, ocrConfidence: 1 });
  return deps;
};

describe('deleteLetter', () => {
  it('loescht_bilder_erinnerungen_antworten_und_laesst_den_anderen_brief', async () => {
    const deps = await setup();
    await setReminders(deps, 'a', { d7: true, d2: true, d0: true });
    await deps.repo.saveSentDraft({ id: 'da', letterId: 'a', way: 'pdf', to: 'X', subject: 'Y', body: 'Z', sentAt: '2026-11-16T09:00:00.000Z', layout: 'din5008' });
    await deps.repo.saveWorkDraft({ id: 'wa', letterId: 'a', content: { to: '', subject: '', body: '' }, layout: 'din5008', source: { kind: 'ai', draft: { to: '', subject: '', body: '' } }, updatedAt: '' });
    await deleteLetter(deps, 'a');
    expect(deps.files.deleted).toEqual(['file://a.jpg']);
    expect(deps.notifications.scheduled).toEqual([]);
    expect(await deps.repo.getLetter('a')).toBeNull();
    expect(await deps.repo.listSentDrafts()).toEqual([]);
    expect(await deps.repo.listWorkDrafts()).toEqual([]);
    expect(await deps.repo.getLetter('b')).not.toBeNull();
    expect((await deps.repo.listPages('b')).length).toBe(1);
  });
});

describe('editLetterDetails', () => {
  it('aendert_titel_todo_und_absender', async () => {
    const deps = await setup();
    await editLetterDetails(deps, 'a', { title: 'Neuer Titel', todo: 'Neue Aufgabe', senderName: 'Stadtwerke Mettmann' });
    const l = await deps.repo.getLetter('a');
    expect(l).toMatchObject({ title: 'Neuer Titel', todo: 'Neue Aufgabe' });
    expect((await deps.repo.getSender(l!.senderId))?.name).toBe('Stadtwerke Mettmann');
    const events = await deps.repo.listEvents('a');
    expect(decodeEvent(events[events.length - 1].text, 'de')).toBe('Angaben geändert');
  });
  it('bekannter_absender_wird_wiederverwendet', async () => {
    const deps = await setup();
    await editLetterDetails(deps, 'a', { title: 'T', todo: 'U', senderName: 'hauptzollamt düsseldorf' });
    expect((await deps.repo.getLetter('a'))?.senderId).toBe('s1');
  });
  it('leerer_titel_wirft', async () => {
    const deps = await setup();
    await expect(editLetterDetails(deps, 'a', { title: '  ', todo: 'U', senderName: 'X' })).rejects.toThrow();
    expect((await deps.repo.getLetter('a'))?.title).toBe('Kfz-Steuer 2027');
  });
});
