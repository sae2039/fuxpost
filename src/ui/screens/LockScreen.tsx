/** @file LockScreen.tsx — App lock with 4-digit PIN keypad and biometrics; a wrong PIN never unlocks, five wrong tries wait 30 seconds; "PIN vergessen?" resets with the 24 words (spec P6, S2). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import { PinLockView } from '../components/PinLockView';

/**
 * Lock screen; unlocks only with the stored PIN or a successful biometric check.
 */
export const LockScreen = () => {
  const hasPin = useApp((s) => Boolean(s.settings.pinHash) || s.hasLockKeys);
  const biometrics = useApp((s) => s.biometricsAvailable);
  const unlockWithPin = useApp((s) => s.unlockWithPin);
  const unlockWithBiometrics = useApp((s) => s.unlockWithBiometrics);
  const lockSeconds = useApp((s) => s.lockSeconds);
  const resetPinWith = useApp((s) => s.resetPinWith);
  return <PinLockView testID="screen-lock" hasPin={hasPin} check={unlockWithPin} waitSeconds={lockSeconds} reset={resetPinWith} biometrics={biometrics ? unlockWithBiometrics : null} />;
};
