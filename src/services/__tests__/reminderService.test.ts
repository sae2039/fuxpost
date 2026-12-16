/** @file reminderService.test.ts — Tests scheduling and cancelling of local reminders (spec H4, P6). */
import { decodeEvent } from '../../domain/eventText';
import { setReminders, setQuickReminder, cancelReminders, NotificationPermissionDenied } from '../reminderService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter } from '../../domain/__tests__/fixtures';

const all = { d7: true, d2: true, d0: true };

const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveLetter(makeLetter({ dueDate: '2026-11-25' }));
  return deps;
};

describe('setReminders', () => {
  it('schedules 7 days, 2 days and the due day and logs it', async () => {
    const deps = await setup();
    const dates = await setReminders(deps, 'l1', all);
    expect(dates).toHaveLength(3);
    expect(deps.notifications.scheduled.map((n) => n.at)).toEqual([new Date(2026, 10, 18, 8), new Date(2026, 10, 23, 8), new Date(2026, 10, 25, 8)]);
    expect(await deps.repo.listReminders('l1')).toHaveLength(3);
    const events = await deps.repo.listEvents('l1');
    const last = events[events.length - 1];
    expect(last.kind).toBe('reminder');
    expect(decodeEvent(last.text, 'de')).toBe('Erinnerungen aktiv: 18.11., 23.11., 25.11.');
  });
  it('replaces earlier reminders instead of doubling them', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', all);
    await setReminders(deps, 'l1', { d7: false, d2: false, d0: true });
    expect(deps.notifications.scheduled).toHaveLength(1);
    expect(await deps.repo.listReminders('l1')).toHaveLength(1);
  });
  it('leaves the amount out with lock-screen privacy', async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), hideAmountsOnLockScreen: true });
    await setReminders(deps, 'l1', all);
    deps.notifications.scheduled.forEach((n) => expect(n.body).not.toContain('€'));
    expect(deps.notifications.scheduled[0].body).toBe('Frist in 7 Tagen: Kfz-Steuer 2027');
  });
  it('shows the amount without lock-screen privacy', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', all);
    expect(deps.notifications.scheduled[2].body).toBe('Frist heute: Kfz-Steuer 2027 · 187,00 €');
  });
  it('throws and stores nothing when permission is denied', async () => {
    const deps = await setup();
    deps.notifications.granted = false;
    await expect(setReminders(deps, 'l1', all)).rejects.toBeInstanceOf(NotificationPermissionDenied);
    expect(await deps.repo.listReminders('l1')).toEqual([]);
  });
  it('logs when all reminders are switched off', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', { d7: false, d2: false, d0: false });
    const events = await deps.repo.listEvents('l1');
    expect(decodeEvent(events[events.length - 1].text, 'de')).toBe('Erinnerungen aktiv: keine');
  });
});

describe('setQuickReminder and cancelReminders', () => {
  it('schedules a quick reminder for letters without deadline', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveLetter(makeLetter({ dueDate: null }));
    const at = await setQuickReminder(deps, 'l1', 'in3days');
    expect(at).toEqual(new Date(2026, 10, 18, 8));
    const events = await deps.repo.listEvents('l1');
    expect(decodeEvent(events[0].text, 'de')).toBe('Erinnerung gesetzt für 18.11.2026');
  });
  it('cancels every scheduled notification of a letter', async () => {
    const deps = await setup();
    await setReminders(deps, 'l1', all);
    await cancelReminders(deps, 'l1');
    expect(deps.notifications.cancelled).toEqual(['n1', 'n2', 'n3']);
    expect(await deps.repo.listReminders('l1')).toEqual([]);
  });
});
