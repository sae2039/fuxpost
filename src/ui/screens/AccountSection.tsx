/** @file AccountSection.tsx — "Konto" in the profile: who is signed in, sign out (data stay on the phone) and delete the account with all data. */
import React from 'react';
import { useApp } from '../../state/AppContext';
import { Card, SectionTitle, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { useT } from '../i18n';
import { DeleteAccountFlow } from './DeleteAccountFlow';

/**
 * Account card of the profile; nothing for phones that have no account.
 */
export const AccountSection = () => {
  const t = useT();
  const account = useApp((s) => s.account);
  const signOutAccount = useApp((s) => s.signOutAccount);
  if (!account) return null;
  return (
    <>
      <SectionTitle>{t('account.title')}</SectionTitle>
      <Card testID="account-card">
        <BodyText>{t('account.signedInAs', { email: account.email })}</BodyText>
        <BodyText muted>{t('account.providerGoogle')}</BodyText>
        <BodyText muted>{t('account.signOutHint')}</BodyText>
        <Button label={t('account.signOut')} variant="secondary" icon="back" onPress={() => void signOutAccount()} />
        <DeleteAccountFlow idleLabel={t('delete.title')} />
      </Card>
    </>
  );
};
