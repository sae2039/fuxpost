/** @file LockScreen.tsx — App lock in the normal app style: the system authentication (fingerprint, Face ID or device lock) starts by itself; the button asks again; no PIN pad (spec A6, S3). */
import React, { useEffect } from 'react';
import { useApp } from '../../state/AppContext';
import { Screen, Card, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { Fuxi } from '../icons/Fuxi';
import { useT } from '../i18n';

/**
 * Lock page.
 */
export const LockScreen = () => {
  const t = useT();
  const unlock = useApp((s) => s.unlockWithBiometrics);

  useEffect(() => { void unlock(); }, [unlock]);

  return (
    <Screen testID="screen-lock" title={t('lock.title')}>
      <Card>
        <Fuxi mood="guard" size={96} />
        <BodyText>{t('lock.text')}</BodyText>
        <Button label={t('lock.unlock')} icon="fingerprint" onPress={() => void unlock()} />
      </Card>
    </Screen>
  );
};
