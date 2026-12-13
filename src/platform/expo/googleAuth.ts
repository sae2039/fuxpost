/** @file googleAuth.ts — Google sign-in (native, @react-native-google-signin) with only the drive.appdata scope; works silently in the background after the first sign-in. */
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { SignInCancelled } from '../ports';
import type { GoogleAuth } from '../googleDriveCloud';
import { UserError } from '../../domain/userError';

const DRIVE_APPDATA_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';

let configured = false;
let cachedToken: string | null = null;

/**
 * Turns a Google sign-in error into one a person can act on (DEVELOPER_ERROR = app not registered in Google Cloud; access_denied/403 = Google project still in test mode).
 * @param e Error thrown by the sign-in SDK.
 */
export const googleSignInError = (e: unknown): Error => {
  const code = typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
  const message = typeof e === 'object' && e !== null && 'message' in e ? String((e as { message: unknown }).message) : '';
  if (/access_denied/i.test(code) || code === '403' || /access_denied|\b403\b/i.test(message)) return new UserError('backup.accessDenied');
  if (code === 'DEVELOPER_ERROR' || code === '10') return new UserError('backup.developerError');
  if (code === 'SIGN_IN_CANCELLED' || code === '12501') return new SignInCancelled();
  if (code === 'PLAY_SERVICES_NOT_AVAILABLE') return new UserError('backup.playServices');
  return e instanceof Error ? e : new Error(String(e));
};

/** Configures the SDK once; the web client id comes from EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID; throws when it is missing. */
const ensureConfigured = (): void => {
  if (configured) return;
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
  if (!webClientId) throw new UserError('backup.notConfigured');
  GoogleSignin.configure({ scopes: [DRIVE_APPDATA_SCOPE], webClientId });
  configured = true;
};

/**
 * Runs an SDK call and translates its errors.
 * @param call SDK call.
 */
const guarded = async <T>(call: () => Promise<T>): Promise<T> => {
  try {
    return await call();
  } catch (e) {
    throw googleSignInError(e);
  }
};

/** Real Google sign-in. */
export const googleAuth: GoogleAuth = {
  /** Shows the Google account picker and returns the chosen e-mail; throws SignInCancelled or a UserError. */
  async signIn() {
    ensureConfigured();
    return guarded(async () => {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const res = await GoogleSignin.signIn();
      if (res.type !== 'success') throw new SignInCancelled();
      cachedToken = null;
      const { email, givenName, familyName } = res.data.user;
      return { email, givenName: givenName ?? '', familyName: familyName ?? '' };
    });
  },

  /** Signs out of Google in Fuxpost. */
  async signOut() {
    ensureConfigured();
    cachedToken = null;
    await GoogleSignin.signOut();
  },

  /** Returns a valid access token; signs in silently first (also in the background task). */
  async accessToken() {
    ensureConfigured();
    if (cachedToken) return cachedToken;
    return guarded(async () => {
      if (!GoogleSignin.getCurrentUser()) {
        const silent = await GoogleSignin.signInSilently();
        if (silent.type !== 'success') throw new Error('Bitte in Fuxpost erneut bei Google anmelden.');
      }
      cachedToken = (await GoogleSignin.getTokens()).accessToken;
      return cachedToken;
    });
  },

  /** Drops the expired token so the next call fetches a new one. */
  async renewToken() {
    if (cachedToken) await GoogleSignin.clearCachedAccessToken(cachedToken);
    cachedToken = null;
  },
};
