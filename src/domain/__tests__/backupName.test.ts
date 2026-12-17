/** @file backupName.test.ts — File name of the exported backup: app name, local date and time, numbered when the name is taken. */
import { exportFileName } from '../backupName';

describe('exportFileName', () => {
  const at = new Date(2026, 11, 17, 7, 5);
  it('uses app name, local date and time', () => {
    expect(exportFileName(at, [])).toBe('FuxPost-Sicherung-2026-12-17-0705.fxb');
  });
  it('numbers the name when it is taken in the target folder', () => {
    expect(exportFileName(at, ['FuxPost-Sicherung-2026-12-17-0705.fxb'])).toBe('FuxPost-Sicherung-2026-12-17-0705 (2).fxb');
  });
  it('takes the next free number', () => {
    expect(exportFileName(at, ['FuxPost-Sicherung-2026-12-17-0705.fxb', 'FuxPost-Sicherung-2026-12-17-0705 (2).fxb'])).toBe('FuxPost-Sicherung-2026-12-17-0705 (3).fxb');
  });
  it('ignores other files', () => {
    expect(exportFileName(at, ['notizen.txt'])).toBe('FuxPost-Sicherung-2026-12-17-0705.fxb');
  });
});
