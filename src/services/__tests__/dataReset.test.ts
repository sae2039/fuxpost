/** @file dataReset.test.ts — Tests "Alle Daten löschen" (spec P6). */
import { wipeEverything } from '../dataReset';
import { setReminders } from '../reminderService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter, makeSender } from '../../domain/__tests__/fixtures';

describe('wipeEverything', () => {
  it('removes letters, images, notifications and settings', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
    await deps.repo.saveSender(makeSender());
    await deps.repo.savePage({ id: 'p1', letterId: 'l1', number: 1, imagePath: 'file://a.jpg', ocrConfidence: 0.9 });
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true, signaturePath: 'M0 0 L1 1', profile: { firstName: '', lastName: '', zip: '', place: '', name: 'Ali E.', street: 'Musterstraße 1', city: '40822 Mettmann', email: 'a@b.de', phone: '0211' } });
    await deps.repo.saveSentDraft({ id: 's1', letterId: null, way: 'pdf', to: 'Amt', subject: 'Antrag', body: 'Text', sentAt: '2026-11-15T09:00:00.000Z', layout: 'din5008' });
    await setReminders(deps, 'l1', { d7: true, d2: true, d0: true });
    await deps.backupKey.set(new Uint8Array(32).fill(1));
    await wipeEverything(deps);
    expect(deps.backupKey.key).toBeNull();
    expect(await deps.repo.listLetters()).toEqual([]);
    expect(await deps.repo.listSenders()).toEqual([]);
    const settings = await deps.repo.getSettings();
    expect(settings.onboardingDone).toBe(false);
    expect(settings.signaturePath).toBeNull();
    expect(settings.profile.name).toBe('');
    expect(await deps.repo.listSentDrafts()).toEqual([]);
    expect(deps.files.deleted).toEqual(['file://a.jpg']);
    expect(deps.notifications.scheduled).toEqual([]);
  });
  it('loescht_ai_schluessel', async () => {
    const deps = await createServiceTestDeps();
    await deps.aiKey.set('k');
    await wipeEverything(deps);
    expect(deps.aiKey.value).toBeNull();
  });
});
