/** @file sendFlow.test.ts — Two-step sending: output first, log only on the user's explicit step; full address kept (A4, K8). */
import { decodeEvent } from '../../domain/eventText';
import { deliverLetter, recordSent } from '../sendService';
import { createServiceTestDeps } from '../testing/testDeps';
import { makeLetter } from '../../domain/__tests__/fixtures';

const draft = { letterId: 'l1', to: 'Frau A\nStraße 1\n12345 Ort', subject: 'Betreff', body: 'Text' };
const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveLetter(makeLetter());
  return deps;
};

describe('deliverLetter', () => {
  it('print_protokolliert_nicht', async () => {
    const deps = await setup();
    await deliverLetter(deps, draft, 'print', 'din5008');
    expect(deps.output.calls.map((c) => c.kind)).toEqual(['print']);
    expect(await deps.repo.listSentDrafts()).toEqual([]);
    expect((await deps.repo.getLetter('l1'))?.status).toBe('open');
  });
  it('pdf_loescht_temp_auch_bei_fehler', async () => {
    const deps = await setup();
    deps.output.share = async () => { throw new Error('cancelled'); };
    await expect(deliverLetter(deps, draft, 'pdf', 'din5008')).rejects.toThrow('cancelled');
    expect(deps.files.deleted).toEqual(['file://letter.pdf']);
    expect(await deps.repo.listSentDrafts()).toEqual([]);
  });
});

describe('recordSent', () => {
  it('behaelt_mehrzeilige_adresse', async () => {
    const deps = await setup();
    const rec = await recordSent(deps, draft, 'print', 'modern');
    expect(rec.to).toBe('Frau A\nStraße 1\n12345 Ort');
    expect((await deps.repo.listSentDrafts())[0]).toMatchObject({ to: 'Frau A\nStraße 1\n12345 Ort', layout: 'modern' });
  });
  it('loescht_work_draft_und_setzt_in_arbeit', async () => {
    const deps = await setup();
    await deps.repo.saveWorkDraft({ id: 'w1', letterId: 'l1', content: draft, layout: 'din5008', source: { kind: 'ai', draft }, updatedAt: '2026-11-15T09:00:00.000Z' });
    await recordSent(deps, draft, 'print', 'din5008', 'w1');
    expect(await deps.repo.getWorkDraft('w1')).toBeNull();
    expect((await deps.repo.getLetter('l1'))?.status).toBe('in_progress');
    const events = await deps.repo.listEvents('l1');
    const last = events[events.length - 1];
    expect(last.kind).toBe('reply');
    expect(decodeEvent(last.text, 'de')).toBe('Antwort gedruckt: Betreff');
  });
});
