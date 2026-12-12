/** @file googleAuthErrors.test.ts — Tests how Google sign-in error codes become messages a person can act on. */
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { googleAuth, googleSignInError } from '../expo/googleAuth';
import { SignInCancelled } from '../ports';
import { UserError } from '../../domain/userError';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(async () => true), signIn: jest.fn(async () => { throw Object.assign(new Error('x'), { code: 'DEVELOPER_ERROR' }); }) },
}));

describe('googleAuth.signIn', () => {
  const saved = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  afterEach(() => { process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = saved; });
  it('ohne_client_id_klare_meldung', async () => {
    delete process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
    const e = await googleAuth.signIn().then(() => null, (err: unknown) => err);
    expect((e as UserError).key).toBe('backup.notConfigured');
    expect(GoogleSignin.signIn).not.toHaveBeenCalled();
  });
  it('developer_error_wird_uebersetzt', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID = 'abc.apps.googleusercontent.com';
    const e = await googleAuth.signIn().then(() => null, (err: unknown) => err);
    expect((e as UserError).key).toBe('backup.developerError');
  });
});

describe('googleSignInError', () => {
  it.each(['DEVELOPER_ERROR', '10', 10])('developer_error_%s', (code) => {
    const e = googleSignInError({ code });
    expect(e).toBeInstanceOf(UserError);
    expect((e as UserError).key).toBe('backup.developerError');
    expect(e.message).toContain('app.fuxpost');
    expect(e.message).toContain('SHA-1');
  });
  it.each([{ code: 'access_denied' }, { code: '403' }, { message: 'Error 403: access_denied' }])('access_denied_%j', (err) => {
    const e = googleSignInError(err);
    expect(e).toBeInstanceOf(UserError);
    expect((e as UserError).key).toBe('backup.accessDenied');
  });
  it('abgebrochen', () => {
    expect(googleSignInError({ code: '12501' })).toBeInstanceOf(SignInCancelled);
    expect(googleSignInError({ code: 'SIGN_IN_CANCELLED' })).toBeInstanceOf(SignInCancelled);
  });
  it('play_dienste', () => {
    expect((googleSignInError({ code: 'PLAY_SERVICES_NOT_AVAILABLE' }) as UserError).key).toBe('backup.playServices');
  });
  it('sonstiges_bleibt', () => {
    const original = new Error('anders');
    expect(googleSignInError(original)).toBe(original);
  });
});
