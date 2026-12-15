/** @file backupPin.test.ts — The backup PIN is exactly four digits and replaces the backup password. */
import { validateBackupPin } from '../account';

describe('validateBackupPin', () => {
  it('accepts_four_digits', () => {
    expect(validateBackupPin('1234')).toBeNull();
  });
  it.each(['123', '12345', '12a4', '', '12 4'])('rejects_%p', (pin) => {
    expect(validateBackupPin(pin)).toBe('auth.pinInvalid');
  });
});
