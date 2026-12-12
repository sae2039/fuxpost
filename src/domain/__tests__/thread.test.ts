/** @file thread.test.ts — Tests grouping letters and replies into one chat-like thread. */
import { buildThread, buildFreeThread } from '../thread';
import { makeLetter } from './fixtures';
import type { SentDraft } from '../../data/letterRepository';

/**
 * Sent draft for tests.
 * @param overrides Fields that differ.
 */
const draft = (overrides: Partial<SentDraft> = {}): SentDraft => ({ id: 'd1', letterId: null, way: 'pdf', to: 'Stadt Solingen', subject: 'Antwort', body: 'Text', sentAt: '2026-12-05T10:00:00.000Z', layout: 'din5008', ...overrides });

describe('buildThread', () => {
  it('gleicher_absender_und_aktenzeichen', () => {
    const a = makeLetter({ id: 'a', senderId: 's1', reference: 'AZ 1', receivedOn: '2026-12-01', title: 'Erster' });
    const b = makeLetter({ id: 'b', senderId: 's1', reference: 'az  1', receivedOn: '2026-12-10', title: 'Zweiter' });
    const other = makeLetter({ id: 'c', senderId: 's2', reference: 'AZ 1', receivedOn: '2026-12-02' });
    const reply = draft({ id: 'd1', letterId: 'a', sentAt: '2026-12-05T10:00:00.000Z' });
    const entries = buildThread({ letter: a, letters: [a, b, other], drafts: [reply, draft({ id: 'd9', letterId: 'c' })] });
    expect(entries.map((e) => `${e.kind}:${e.id}`)).toEqual(['received:a', 'sent:d1', 'received:b']);
    expect(entries[1]).toMatchObject({ letterId: 'a', draftId: 'd1', title: 'Antwort' });
    expect(entries[0]).toMatchObject({ letterId: 'a', draftId: null, title: 'Erster' });
  });
  it('ohne_aktenzeichen_allein', () => {
    const a = makeLetter({ id: 'a', senderId: 's1', reference: null, receivedOn: '2026-12-01' });
    const b = makeLetter({ id: 'b', senderId: 's1', reference: null, receivedOn: '2026-12-10' });
    const entries = buildThread({ letter: a, letters: [a, b], drafts: [draft({ letterId: 'a' }), draft({ id: 'd2', letterId: 'b' })] });
    expect(entries.map((e) => e.id)).toEqual(['a', 'd1']);
  });
  it('nur_der_brief_ohne_antworten', () => {
    const a = makeLetter({ id: 'a', reference: null });
    expect(buildThread({ letter: a, letters: [a], drafts: [] })).toHaveLength(1);
  });
  it('gleiche_zeit_empfangen_vor_gesendet', () => {
    const a = makeLetter({ id: 'a', reference: null, receivedOn: '2026-12-05' });
    const entries = buildThread({ letter: a, letters: [a], drafts: [draft({ letterId: 'a', sentAt: '2026-12-05T00:00:00.000Z' })] });
    expect(entries.map((e) => e.kind)).toEqual(['received', 'sent']);
  });
});

describe('buildFreeThread', () => {
  it('freier_brief_gleicher_empfaenger', () => {
    const d1 = draft({ id: 'd1', to: 'Stadt  Solingen', sentAt: '2026-12-01T10:00:00.000Z' });
    const d2 = draft({ id: 'd2', to: 'stadt solingen', sentAt: '2026-12-07T10:00:00.000Z' });
    const d3 = draft({ id: 'd3', to: 'Finanzamt', sentAt: '2026-12-03T10:00:00.000Z' });
    const reply = draft({ id: 'd4', letterId: 'a', to: 'Stadt Solingen' });
    const entries = buildFreeThread({ draft: d1, letters: [], drafts: [d1, d2, d3, reply] });
    expect(entries.map((e) => e.id)).toEqual(['d1', 'd2']);
    expect(entries.every((e) => e.kind === 'sent')).toBe(true);
  });
  it('enthaelt_empfangene_briefe_des_absenders_gleichen_namens', () => {
    const d1 = draft({ id: 'd1', to: 'Hauptzollamt Düsseldorf', sentAt: '2026-12-02T10:00:00.000Z' });
    const received = makeLetter({ id: 'r', senderId: 's1', receivedOn: '2026-12-01' });
    const entries = buildFreeThread({ draft: d1, letters: [received], drafts: [d1], senderNames: { s1: 'Hauptzollamt Düsseldorf' } });
    expect(entries.map((e) => `${e.kind}:${e.id}`)).toEqual(['received:r', 'sent:d1']);
  });
});
