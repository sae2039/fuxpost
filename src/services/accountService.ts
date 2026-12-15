/** @file accountService.ts — The local account (no server): sign in with Google (fills the profile with the Google name), sign out; the Google sign-up also sets up the backup. */
import { normalizeEmail, validatePassword } from '../domain/account';
import { composeProfile } from '../domain/profile';
import { UserError } from '../domain/userError';
import type { ServiceDeps } from './deps';
import { cloudHasBackup, setupBackup } from './backupService';
import type { ProviderConfig } from '../platform/ports';

/** What the Google button leads to: straight in, a new backup password, or a restore of the existing backup. */
export type GoogleResult = 'signedIn' | 'needsPassword' | 'needsRestore';

const GOOGLE: ProviderConfig = { provider: 'google' };

/**
 * Stores whether the user is signed in.
 * @param deps Services. @param signedIn New value.
 */
const setSignedIn = async (deps: ServiceDeps, signedIn: boolean): Promise<void> => {
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn });
};

/**
 * Fills the empty profile fields with the Google name and e-mail (what the user already typed stays).
 * @param deps Services. @param email Google account e-mail.
 */
const prefillProfile = async (deps: ServiceDeps, email: string): Promise<void> => {
  const settings = await deps.repo.getSettings();
  const name = deps.cloud.signedInName();
  const p = settings.profile;
  const profile = composeProfile({ ...p, firstName: p.firstName || name?.firstName || '', lastName: p.lastName || name?.lastName || '', email: p.email || email });
  await deps.repo.saveSettings({ ...settings, profile });
};

/**
 * Google sign-in: opens the account picker; decides what comes next.
 * @param deps Services.
 */
export const signInGoogle = async (deps: ServiceDeps): Promise<GoogleResult> => {
  deps.cloud.use(GOOGLE);
  const email = normalizeEmail(await deps.cloud.signIn());
  const account = await deps.account.get();
  if (account?.provider === 'google' && account.email !== email) throw new UserError('auth.otherAccount');
  if (account?.provider === 'google') {
    await setSignedIn(deps, true);
    return 'signedIn';
  }
  if (account) {
    await deps.account.set({ email, provider: 'google', hash: null, salt: null });
    await setSignedIn(deps, true);
    return 'signedIn';
  }
  await prefillProfile(deps, email);
  return (await cloudHasBackup(deps, GOOGLE)) ? 'needsRestore' : 'needsPassword';
};

/**
 * Finishes the first Google sign-in: creates the account, sets the backup password and switches the backup on in Google Drive.
 * @param deps Services. @param backupPassword New backup password.
 */
export const completeGoogleSignUp = async (deps: ServiceDeps, backupPassword: string): Promise<void> => {
  const invalid = validatePassword(backupPassword);
  if (invalid) throw new UserError(invalid);
  deps.cloud.use(GOOGLE);
  const email = normalizeEmail(await deps.cloud.signIn());
  await deps.account.set({ email, provider: 'google', hash: null, salt: null });
  await setSignedIn(deps, true);
  await setupBackup(deps, GOOGLE, backupPassword);
};

/**
 * Signs out: ends the Google session; data and the PIN lock stay on the phone.
 * @param deps Services.
 */
export const signOut = async (deps: ServiceDeps): Promise<void> => {
  await setSignedIn(deps, false);
  await deps.cloud.signOut().catch(() => undefined);
};
