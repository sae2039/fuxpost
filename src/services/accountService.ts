/** @file accountService.ts — The local account (no server): register, sign in with e-mail or Google, sign out; the Google sign-up also sets up the backup. */
import { bytesToHex } from '@noble/hashes/utils.js';
import { hashPassword, normalizeEmail, validateEmail, validatePassword, verifyPassword } from '../domain/account';
import { UserError } from '../domain/userError';
import type { ServiceDeps } from './deps';
import { cloudHasBackup, setupBackup } from './backupService';
import type { ProviderConfig } from '../platform/ports';

/** What the Google button leads to: straight in, a new backup password, or a restore of the existing backup. */
export type GoogleResult = 'signedIn' | 'needsPassword' | 'needsRestore';

const GOOGLE: ProviderConfig = { provider: 'google' };
const SALT_LENGTH = 16;

/**
 * Stores whether the user is signed in.
 * @param deps Services. @param signedIn New value.
 */
const setSignedIn = async (deps: ServiceDeps, signedIn: boolean): Promise<void> => {
  await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), signedIn });
};

/**
 * Creates the account on this phone and signs in.
 * @param deps Services. @param email E-mail as typed. @param password Password.
 */
export const register = async (deps: ServiceDeps, email: string, password: string): Promise<void> => {
  const emailError = validateEmail(email);
  if (emailError) throw new UserError(emailError);
  const passwordError = validatePassword(password);
  if (passwordError) throw new UserError(passwordError);
  if (await deps.account.get()) throw new UserError('auth.exists');
  const salt = bytesToHex(deps.crypto.randomBytes(SALT_LENGTH));
  await deps.account.set({ email: normalizeEmail(email), provider: 'email', hash: await hashPassword(password, salt), salt });
  await setSignedIn(deps, true);
};

/**
 * Signs in with e-mail and password; the message never says whether the e-mail or the password was wrong.
 * @param deps Services. @param email E-mail as typed. @param password Password.
 */
export const signInEmail = async (deps: ServiceDeps, email: string, password: string): Promise<void> => {
  const account = await deps.account.get();
  if (!account) throw new UserError('auth.noAccount');
  if (account.provider !== 'email' || !account.hash || !account.salt) throw new UserError('auth.useGoogle');
  const ok = normalizeEmail(email) === account.email && (await verifyPassword(password, account.salt, account.hash));
  if (!ok) throw new UserError('auth.wrongPassword');
  await setSignedIn(deps, true);
};

/**
 * Google sign-in: opens the account picker; decides what comes next.
 * @param deps Services.
 */
export const signInGoogle = async (deps: ServiceDeps): Promise<GoogleResult> => {
  deps.cloud.use(GOOGLE);
  const email = normalizeEmail(await deps.cloud.signIn());
  const account = await deps.account.get();
  if (account) {
    if (account.provider !== 'google' || account.email !== email) throw new UserError('auth.otherAccount');
    await setSignedIn(deps, true);
    return 'signedIn';
  }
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
 * Signs out; data and the PIN lock stay on the phone.
 * @param deps Services.
 */
export const signOut = async (deps: ServiceDeps): Promise<void> => {
  await setSignedIn(deps, false);
};
