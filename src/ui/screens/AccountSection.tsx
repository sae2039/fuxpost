/** @file AccountSection.tsx — "Konto" in the profile: who is signed in, and sign out (data stay on the phone). */
import React from 'react';
import { useApp } from '../../state/AppContext';
import { Card, SectionTitle, BodyText } from '../components/Screen';
import { Button } from '../components/Button';
import { useT } from '../i18n';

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
        <BodyText muted>{t(account.provider === 'google' ? 'account.providerGoogle' : 'account.providerEmail')}</BodyText>
        <BodyText muted>{t('account.signOutHint')}</BodyText>
        <Button label={t('account.signOut')} variant="secondary" icon="back" onPress={() => void signOutAccount()} />
      </Card>
    </>
  );
};
