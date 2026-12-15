/** @file accountService.test.ts — Tests Google sign-in (profile prefill, old e-mail account), signing out and the first Google sign-up with backup password. */
import { signInGoogle, completeGoogleSignUp, signOut } from '../accountService';
import { setupBackup } from '../backupService';
import { wipeEverything } from '../dataReset';
import { createServiceTestDeps } from '../testing/testDeps';

const PASSWORD = 'geheim123';

describe('Google sign-in', () => {
  it('needs a backup password for a new account without a cloud backup', async () => {
    const deps = await createServiceTestDeps();
    expect(await signInGoogle(deps)).toBe('needsPassword');
    expect(deps.cloud.used).toEqual({ provider: 'google' });
    expect(deps.account.account).toBeNull();
  });
  it('offers the restore when the Google account already holds a backup', async () => {
    const old = await createServiceTestDeps();
    await setupBackup(old, { provider: 'google' }, PASSWORD);
    const phone = await createServiceTestDeps();
    phone.cloud.files = old.cloud.files;
    expect(await signInGoogle(phone)).toBe('needsRestore');
  });
  it('signs in the same Google account again, and refuses another one', async () => {
    const deps = await createServiceTestDeps();
    await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    expect(await signInGoogle(deps)).toBe('signedIn');
    expect((await deps.repo.getSettings()).signedIn).toBe(true);
    deps.cloud.account = 'other@example.com';
    await expect(signInGoogle(deps)).rejects.toMatchObject({ key: 'auth.otherAccount' });
  });
  it('turns an old e-mail account into the Google account', async () => {
    const deps = await createServiceTestDeps();
    deps.account.account = { email: 'old@example.com', provider: 'email', hash: 'h', salt: 's' };
    expect(await signInGoogle(deps)).toBe('signedIn');
    expect(deps.account.account).toEqual({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    expect((await deps.repo.getSettings()).signedIn).toBe(true);
  });
  it('fills the profile with name and e-mail from Google for a new account', async () => {
    const deps = await createServiceTestDeps();
    await signInGoogle(deps);
    expect((await deps.repo.getSettings()).profile).toMatchObject({ firstName: 'Ali', lastName: 'Eskandary', name: 'Ali Eskandary', email: 'ali@example.com' });
  });
  it('does not overwrite profile fields that are already filled', async () => {
    const deps = await createServiceTestDeps();
    const s = await deps.repo.getSettings();
    await deps.repo.saveSettings({ ...s, profile: { ...s.profile, firstName: 'Eva' } });
    await signInGoogle(deps);
    expect((await deps.repo.getSettings()).profile).toMatchObject({ firstName: 'Eva', lastName: 'Eskandary' });
  });
  it('keeps the fields empty when Google sends no name', async () => {
    const deps = await createServiceTestDeps();
    deps.cloud.givenName = '';
    deps.cloud.familyName = '';
    expect(await signInGoogle(deps)).toBe('needsPassword');
    expect((await deps.repo.getSettings()).profile).toMatchObject({ firstName: '', lastName: '' });
  });
  it('completes the sign-up: account, backup password, backup on in Google Drive', async () => {
    const deps = await createServiceTestDeps();
    await signInGoogle(deps);
    await completeGoogleSignUp(deps, PASSWORD);
    expect(deps.account.account).toEqual({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    const s = await deps.repo.getSettings();
    expect(s.signedIn).toBe(true);
    expect(s.backup).toMatchObject({ enabled: true, provider: 'google', account: 'ali@example.com' });
    expect(deps.cloud.files.has('snapshot.fxb')).toBe(true);
  });
  it('rejects a short backup password without creating the account', async () => {
    const deps = await createServiceTestDeps();
    await expect(completeGoogleSignUp(deps, 'kurz')).rejects.toMatchObject({ key: 'auth.passwordShort' });
    expect(deps.account.account).toBeNull();
  });
});

describe('signOut and wipe', () => {
  it('keeps the data when signing out', async () => {
    const deps = await createServiceTestDeps();
    await deps.account.set({ email: 'a@b.de', provider: 'google', hash: null, salt: null });
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: { ...(await deps.repo.getSettings()).profile, firstName: 'Ali', name: 'Ali' } });
    await signOut(deps);
    expect((await deps.repo.getSettings()).profile.firstName).toBe('Ali');
    expect(deps.account.account?.email).toBe('a@b.de');
  });
  it('K3: signing out ends the Google session and marks the user signed out', async () => {
    const deps = await createServiceTestDeps();
    await deps.account.set({ email: 'ali@example.com', provider: 'google', hash: null, salt: null });
    await signInGoogle(deps);
    expect(deps.cloud.signedIn).toBe(true);
    await signOut(deps);
    expect(deps.cloud.signedIn).toBe(false);
    expect((await deps.repo.getSettings()).signedIn).toBe(false);
  });
  it('wipeEverything also removes the account and the WebDAV password', async () => {
    const deps = await createServiceTestDeps();
    await deps.account.set({ email: 'a@b.de', provider: 'google', hash: null, salt: null });
    await deps.backupCredentials.setWebDavPassword('x');
    await wipeEverything(deps);
    expect(deps.account.account).toBeNull();
    expect(deps.backupCredentials.webdavPassword).toBeNull();
    expect((await deps.repo.getSettings()).signedIn).toBe(false);
  });
});
