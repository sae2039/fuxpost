/** @file accountService.test.ts — Tests registering, signing in (e-mail, Google), signing out and the first Google sign-up with backup password. */
import { register, signInEmail, signInGoogle, completeGoogleSignUp, signOut } from '../accountService';
import { setupBackup } from '../backupService';
import { wipeEverything } from '../dataReset';
import { createServiceTestDeps } from '../testing/testDeps';

const PASSWORD = 'geheim123';

describe('register', () => {
  it('stores the account with a hash and signs in, e-mail lower-cased', async () => {
    const deps = await createServiceTestDeps();
    await register(deps, ' Ali@Example.COM ', PASSWORD);
    expect(deps.account.account).toMatchObject({ email: 'ali@example.com', provider: 'email' });
    expect(deps.account.account?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(deps.account.account)).not.toContain(PASSWORD);
    expect((await deps.repo.getSettings()).signedIn).toBe(true);
  });
  it('rejects a bad e-mail, a short password and a second account', async () => {
    const deps = await createServiceTestDeps();
    await expect(register(deps, 'abc', PASSWORD)).rejects.toMatchObject({ key: 'auth.emailInvalid' });
    await expect(register(deps, 'a@b.de', '1234567')).rejects.toMatchObject({ key: 'auth.passwordShort' });
    expect(deps.account.account).toBeNull();
    await register(deps, 'a@b.de', PASSWORD);
    await expect(register(deps, 'c@d.de', PASSWORD)).rejects.toMatchObject({ key: 'auth.exists' });
  });
});

describe('signInEmail', () => {
  it('signs in with e-mail (any case, spaces) and the right password, also after sign-out', async () => {
    const deps = await createServiceTestDeps();
    await register(deps, 'ali@example.com', PASSWORD);
    await signOut(deps);
    expect((await deps.repo.getSettings()).signedIn).toBe(false);
    await signInEmail(deps, '  ALI@example.com ', PASSWORD);
    expect((await deps.repo.getSettings()).signedIn).toBe(true);
  });
  it('gives one message for a wrong password and a wrong e-mail', async () => {
    const deps = await createServiceTestDeps();
    await register(deps, 'ali@example.com', PASSWORD);
    await signOut(deps);
    await expect(signInEmail(deps, 'ali@example.com', 'falsch12345')).rejects.toMatchObject({ key: 'auth.wrongPassword' });
    await expect(signInEmail(deps, 'other@example.com', PASSWORD)).rejects.toMatchObject({ key: 'auth.wrongPassword' });
    expect((await deps.repo.getSettings()).signedIn).toBe(false);
  });
  it('says there is no account, and points a Google account to Google', async () => {
    const deps = await createServiceTestDeps();
    await expect(signInEmail(deps, 'a@b.de', PASSWORD)).rejects.toMatchObject({ key: 'auth.noAccount' });
    await deps.account.set({ email: 'a@b.de', provider: 'google', hash: null, salt: null });
    await expect(signInEmail(deps, 'a@b.de', PASSWORD)).rejects.toMatchObject({ key: 'auth.useGoogle' });
  });
});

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
    deps.account.account = { email: 'ali@example.com', provider: 'email', hash: 'h', salt: 's' };
    deps.cloud.account = 'ali@example.com';
    await expect(signInGoogle(deps)).rejects.toMatchObject({ key: 'auth.otherAccount' });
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
    await register(deps, 'a@b.de', PASSWORD);
    await deps.repo.saveSettings({ ...(await deps.repo.getSettings()), profile: { ...(await deps.repo.getSettings()).profile, firstName: 'Ali', name: 'Ali' } });
    await signOut(deps);
    expect((await deps.repo.getSettings()).profile.firstName).toBe('Ali');
    expect(deps.account.account?.email).toBe('a@b.de');
  });
  it('wipeEverything also removes the account and the WebDAV password', async () => {
    const deps = await createServiceTestDeps();
    await register(deps, 'a@b.de', PASSWORD);
    await deps.backupCredentials.setWebDavPassword('x');
    await wipeEverything(deps);
    expect(deps.account.account).toBeNull();
    expect(deps.backupCredentials.webdavPassword).toBeNull();
    expect((await deps.repo.getSettings()).signedIn).toBe(false);
  });
});
