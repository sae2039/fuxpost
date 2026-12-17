/** @file sentOutput.test.ts — Print, share, save and mail a sent letter again from the archive (S2, A2). */
import { printSent, shareSentPdf, saveSentPdf, emailSent } from '../sentOutput';
import { recordSent } from '../sendService';
import { createServiceTestDeps, type TestServiceDeps } from '../testing/testDeps';
import { makeLetter, makeSender, sampleProfile } from '../../domain/__tests__/fixtures';

/**
 * Phone that has sent one reply and one free letter.
 * @param paper Paper of the sent letters, or undefined for an old entry without paper.
 */
const phoneWithSent = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSender(makeSender());
  await deps.repo.saveLetter(makeLetter({ reference: 'KFZ 4711-26' }));
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: sampleProfile, paper: { size: 'a3', orientation: 'landscape' }, signaturePath: 'file://sign-alt.png' });
  const reply = await recordSent(deps, { to: 'Amt\nStraße 1', subject: 'Antwort', body: 'Sehr geehrte Damen und Herren', letterId: 'l1' }, 'pdf', 'magazin');
  const free = await recordSent(deps, { to: 'Firma', subject: 'Kündigung', body: 'Hiermit kündige ich', letterId: null }, 'print', 'din5008');
  return { deps, reply, free };
};

/**
 * Snapshot of everything the send log and the letters hold.
 * @param deps Phone.
 */
const stateOf = async (deps: TestServiceDeps) => JSON.stringify({ sent: await deps.repo.listSentDrafts(), letters: await deps.repo.listLetters(), work: await deps.repo.listWorkDrafts(), events: await deps.repo.listEvents('l1') });

describe('sent letter output', () => {
  it('print_uses_sent_layout_paper_and_sent_date', async () => {
    const { deps, reply } = await phoneWithSent();
    await printSent(deps, reply.id);
    const print = deps.output.calls.find((c) => c.kind === 'print')!;
    expect(print.arg).toContain('Sehr geehrte Damen und Herren');
    expect(print.arg).toContain('15.11.2026');
    expect(deps.output.papers).toEqual([{ size: 'a3', orientation: 'landscape' }]);
  });
  it('works_for_free_letter_without_letter_id', async () => {
    const { deps, free } = await phoneWithSent();
    await shareSentPdf(deps, free.id);
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'share']);
    expect(deps.files.deleted).toEqual(['file://letter.pdf']);
  });
  it('save_writes_a_named_pdf_into_the_chosen_folder', async () => {
    const { deps, reply } = await phoneWithSent();
    const name = await saveSentPdf(deps, reply.id, 'content://save');
    expect(name).toBe('Brief-Antwort-2026-11-15.pdf');
    expect(deps.output.saved).toEqual([{ dirUri: 'content://save', name, pdfPath: 'file://letter.pdf' }]);
    expect(deps.files.deleted).toEqual(['file://letter.pdf']);
  });
  it('email_attaches_the_pdf_with_the_subject', async () => {
    const { deps, reply } = await phoneWithSent();
    await emailSent(deps, reply.id);
    expect(deps.output.calls.find((c) => c.kind === 'email')!.arg).toBe('Antwort|file://letter.pdf');
  });
  it('actions_leave_log_letters_and_drafts_unchanged', async () => {
    const { deps, reply, free } = await phoneWithSent();
    const before = await stateOf(deps);
    await printSent(deps, reply.id);
    await shareSentPdf(deps, free.id);
    await saveSentPdf(deps, reply.id, 'content://save');
    await emailSent(deps, free.id);
    expect(await stateOf(deps)).toBe(before);
  });
  it('new_sent_keeps_sender_data: a later change of profile, signature or reference does not change the letter', async () => {
    const { deps, reply } = await phoneWithSent();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: { ...sampleProfile, name: 'Neuer Absender', street: 'Neue Straße 9' }, signaturePath: 'file://sign-neu.png' });
    await deps.repo.saveLetter(makeLetter({ reference: 'NEU 1' }));
    await printSent(deps, reply.id);
    const html = deps.output.calls.find((c) => c.kind === 'print')!.arg;
    expect(html).toContain(sampleProfile.street);
    expect(html).not.toContain('Neue Straße 9');
    expect(html).toContain('KFZ 4711-26');
    expect(html).not.toContain('NEU 1');
    expect(html).toContain('sign-alt.png');
    expect(html).not.toContain('sign-neu.png');
  });
  it('old_entry_fallback: an entry without stored sender data uses today\'s profile; a missing paper means A4 portrait', async () => {
    const deps = await createServiceTestDeps();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: sampleProfile });
    await deps.repo.saveSentDraft({ id: 'old', letterId: null, way: 'pdf', to: 'Amt', subject: 'Alt', body: 'Alter Text', sentAt: '2026-01-02T10:00:00.000Z', layout: 'din5008' });
    await printSent(deps, 'old');
    expect(deps.output.calls.find((c) => c.kind === 'print')!.arg).toContain(sampleProfile.street);
    expect(deps.output.papers).toEqual([{ size: 'a4', orientation: 'portrait' }]);
  });
  it('unknown_id_throws', async () => {
    const { deps } = await phoneWithSent();
    await expect(printSent(deps, 'weg')).rejects.toThrow();
  });
});
