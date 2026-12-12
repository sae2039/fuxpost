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
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), onboardingDone: true });
    await setReminders(deps, 'l1', { d7: true, d2: true, d0: true });
    await wipeEverything(deps);
    expect(await deps.repo.listLetters()).toEqual([]);
    expect(await deps.repo.listSenders()).toEqual([]);
    expect((await deps.repo.getSettings()).onboardingDone).toBe(false);
    expect(deps.files.deleted).toEqual(['file://a.jpg']);
    expect(deps.notifications.scheduled).toEqual([]);
  });
});
