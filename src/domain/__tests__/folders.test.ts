/** @file folders.test.ts — Tests for the folder list and sender folder learning (spec A1). */
import { STANDARD_FOLDERS, SENT_FOLDER, resolveFolder, learnFolder } from '../folders';
import { makeSender } from './fixtures';

describe('folders', () => {
  it('has the 8 standard folders and the sent folder', () => {
    expect(STANDARD_FOLDERS).toEqual(['Behörden', 'Steuern', 'Versicherung', 'Bank', 'Arbeit', 'Wohnung', 'Gesundheit', 'Auto']);
    expect(SENT_FOLDER).toBe('Gesendet');
  });
  it('prefers the learned folder of the sender', () => {
    expect(resolveFolder('Auto', makeSender({ defaultFolder: 'Steuern' }))).toBe('Steuern');
    expect(resolveFolder('Auto', makeSender())).toBe('Auto');
    expect(resolveFolder('Auto', null)).toBe('Auto');
  });
  it('learns a folder without changing the input', () => {
    const s = makeSender();
    expect(learnFolder(s, 'Steuern').defaultFolder).toBe('Steuern');
    expect(s.defaultFolder).toBeNull();
  });
});
