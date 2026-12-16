/** @file sendService.test.ts — Tests print, PDF share and e-mail of a DIN 5008 letter plus the send log (spec W9, W10). */
import { decodeEvent, encodeEvent } from '../../domain/eventText';
import { send } from '../sendService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter } from '../../domain/__tests__/fixtures';

const draft = { letterId: 'l1', to: 'Hauptzollamt Düsseldorf\nPostfach 10 12 51', subject: 'Antrag auf Ratenzahlung', body: 'Sehr geehrte Damen und Herren,\n\nText' };

const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveLetter(makeLetter());
  return deps;
};

describe('send', () => {
  it('shares a PDF', async () => {
    const deps = await setup();
    await send(deps, draft, 'pdf');
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'share']);
    expect(String(deps.output.calls[0].arg).replace(/<[^>]+>/g, '')).toContain('Ihr Zeichen: KFZ 4711-26');
  });
  it('mails the PDF as attachment', async () => {
    const deps = await setup();
    await send(deps, draft, 'email');
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['pdf', 'email']);
    expect(deps.output.calls[1].arg).toBe('Antrag auf Ratenzahlung|file://letter.pdf');
  });
  it('deletes the temporary PDF after sharing or mailing, also on failure', async () => {
    const deps = await setup();
    await send(deps, draft, 'pdf');
    await send(deps, draft, 'email');
    deps.output.share = async () => { throw new Error('cancelled'); };
    await expect(send(deps, draft, 'pdf')).rejects.toThrow('cancelled');
    expect(deps.files.deleted).toEqual(['file://letter.pdf', 'file://letter.pdf', 'file://letter.pdf']);
  });
  it('hands the chosen paper to the PDF and the print dialog', async () => {
    const deps = await setup();
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), paper: { size: 'a3', orientation: 'landscape' } });
    await send(deps, draft, 'pdf');
    await send(deps, draft, 'print');
    expect(deps.output.papers).toEqual([{ size: 'a3', orientation: 'landscape' }, { size: 'a3', orientation: 'landscape' }]);
  });
  it('prints the HTML', async () => {
    const deps = await setup();
    await send(deps, draft, 'print');
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['print']);
  });
  it('moves an open letter to in progress and logs the reply', async () => {
    const deps = await setup();
    const rec = await send(deps, draft, 'pdf');
    expect((await deps.repo.getLetter('l1'))?.status).toBe('in_progress');
    const events = await deps.repo.listEvents('l1');
    const last = events[events.length - 1];
    expect(last.kind).toBe('reply');
    expect(decodeEvent(last.text, 'de')).toBe('Antwort als PDF geteilt: Antrag auf Ratenzahlung');
    expect(last.text).toBe(encodeEvent('event.reply.pdf', { subject: 'Antrag auf Ratenzahlung' }));
    expect(rec).toMatchObject({ way: 'pdf', to: 'Hauptzollamt Düsseldorf\nPostfach 10 12 51', subject: 'Antrag auf Ratenzahlung' });
    expect((await deps.repo.listSentDrafts()).map((d) => d.subject)).toEqual(['Antrag auf Ratenzahlung']);
  });
  it('keeps a done letter done', async () => {
    const deps = await setup();
    await deps.repo.saveLetter(makeLetter({ status: 'done', doneReason: 'paid' }));
    await send(deps, draft, 'print');
    expect((await deps.repo.getLetter('l1'))?.status).toBe('done');
  });
  it('logs a new letter without letter id', async () => {
    const deps = await setup();
    await send(deps, { ...draft, letterId: null }, 'pdf');
    expect(await deps.repo.listSentDrafts()).toHaveLength(1);
    expect((await deps.repo.getLetter('l1'))?.status).toBe('open');
  });
  it('uses_the_chosen_layout_and_stores_it', async () => {
    const deps = await setup();
    const rec = await send(deps, draft, 'print', 'modern');
    expect(deps.output.calls[0].arg).toContain('#1F4E79');
    expect(rec.layout).toBe('modern');
    expect((await deps.repo.listSentDrafts())[0].layout).toBe('modern');
  });
  it('defaults_to_din5008', async () => {
    const deps = await setup();
    expect((await send(deps, draft, 'print')).layout).toBe('din5008');
  });
  it('does not log anything when output fails', async () => {
    const deps = await setup();
    deps.output.share = async () => { throw new Error('cancelled'); };
    await expect(send(deps, draft, 'pdf')).rejects.toThrow('cancelled');
    expect(await deps.repo.listSentDrafts()).toEqual([]);
  });
});
