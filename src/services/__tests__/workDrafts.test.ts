/** @file workDrafts.test.ts — Draft services: save, delete, reopen a sent letter, AI regenerate and tone for AI letters (K5, K6, K8). */
import { saveDraft, deleteWorkDraft, deleteSentLetter, reopenSentAsDraft, regenerateDraft, reviseDraftTone } from '../workDrafts';
import { createServiceTestDeps } from '../testing/testDeps';
import type { WorkDraft } from '../../data/letterRepository';

const PROFILE = { firstName: '', lastName: '', zip: '', place: '', name: 'Anna Beispiel', street: 'Lindenweg 3', city: '40822 Mettmann', email: '', phone: '' };
const CONTENT = { to: 'Frau A\nStraße 1\n12345 Ort', subject: 'Betreff', body: 'Text' };
const setup = async () => {
  const deps = await createServiceTestDeps();
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), privacyMode: false, profile: PROFILE, aiConnection: { provider: 'openai', model: 'm', baseUrl: null } });
  return deps;
};
const wd = (over: Partial<WorkDraft> = {}): WorkDraft => ({ id: 'w1', letterId: null, content: CONTENT, layout: 'modern', source: { kind: 'ai', draft: CONTENT }, updatedAt: '', ...over });

describe('work draft services', () => {
  it('saveDraft_setzt_zeitstempel_und_deleteWorkDraft_loescht', async () => {
    const deps = await setup();
    await saveDraft(deps, wd());
    expect((await deps.repo.getWorkDraft('w1'))?.updatedAt).toBe(deps.clock.now().toISOString());
    await deleteWorkDraft(deps, 'w1');
    expect(await deps.repo.listWorkDrafts()).toEqual([]);
  });
  it('deleteSentLetter_loescht_nur_diesen_eintrag', async () => {
    const deps = await setup();
    await deps.repo.saveSentDraft({ id: 'd1', letterId: null, way: 'pdf', to: 'A', subject: 'S', body: 'B', sentAt: '2026-11-16T09:00:00.000Z', layout: 'din5008' });
    await deps.repo.saveSentDraft({ id: 'd2', letterId: null, way: 'pdf', to: 'A', subject: 'S', body: 'B', sentAt: '2026-11-17T09:00:00.000Z', layout: 'din5008' });
    await deleteSentLetter(deps, 'd1');
    expect((await deps.repo.listSentDrafts()).map((d) => d.id)).toEqual(['d2']);
  });
  it('reopenSentAsDraft_behaelt_inhalt_layout_adresse_und_protokoll', async () => {
    const deps = await setup();
    await deps.repo.saveSentDraft({ id: 'd1', letterId: 'l1', way: 'print', to: CONTENT.to, subject: 'Betreff', body: 'Text', sentAt: '2026-11-16T09:00:00.000Z', layout: 'modern' });
    const d = await reopenSentAsDraft(deps, 'd1');
    expect(d).toMatchObject({ letterId: 'l1', layout: 'modern', content: CONTENT });
    expect(await deps.repo.getWorkDraft(d.id)).toMatchObject({ content: CONTENT, layout: 'modern' });
    expect(await deps.repo.listSentDrafts()).toHaveLength(1);
  });
  it('regenerateDraft_nutzt_request', async () => {
    const deps = await setup();
    deps.ai.response = { to: 'Amt', subject: 'Neu', body: 'Neuer Text' };
    const out = await regenerateDraft(deps, wd({ source: { kind: 'ai', draft: CONTENT, request: { description: 'Ich brauche Zeit', reply: { title: 'Mahnung', text: 'Zahlen Sie' } } } }));
    expect(out).toEqual({ to: 'Amt', subject: 'Neu', body: 'Neuer Text' });
    expect(deps.ai.received[0]).toContain('Ich brauche Zeit');
    expect(deps.ai.received[0]).toContain('Zahlen Sie');
  });
  it('regenerateDraft_ohne_request_wirft', async () => {
    const deps = await setup();
    await expect(regenerateDraft(deps, wd())).rejects.toThrow();
  });
  it('reviseDraftTone_ruft_revise_mit_tone', async () => {
    const deps = await setup();
    deps.ai.response = { to: CONTENT.to, subject: 'Betreff', body: 'Freundlicher Text' };
    expect((await reviseDraftTone(deps, CONTENT, 'friendly')).body).toBe('Freundlicher Text');
    expect(deps.ai.tasks[0].name).toBe('letter_revision');
  });
});
