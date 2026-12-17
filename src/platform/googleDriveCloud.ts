/** @file googleDriveCloud.ts — Google Drive REST client for the hidden app folder (scope drive.appdata): the user cannot see or change these files in Drive, other apps cannot read them. */
import type { BackupCloudPort } from './ports';
import { UserError } from '../domain/userError';

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

/** The Google account that signed in: e-mail and the name from the Google profile ('' when Google sends none). */
type GoogleUser = { email: string; givenName: string; familyName: string };

/** Google sign-in as needed by the Drive client (real: google-signin, tests: fake). */
export type GoogleAuth = {
  signIn(): Promise<GoogleUser>;
  signOut(): Promise<void>;
  accessToken(): Promise<string>;
  /** Forgets the cached token so the next accessToken() fetches a fresh one. */
  renewToken(): Promise<void>;
};

type DriveFile = { id: string; name: string };
type FileList = { files: DriveFile[]; nextPageToken?: string };

/**
 * Error for a failed Drive call.
 * @param status HTTP status.
 */
const driveError = (status: number): Error =>
  status === 403 ? new UserError('error.driveFull') : new UserError('error.driveStatus', { status });

/**
 * Creates the Drive client.
 * @param auth Google sign-in. @param fetchFn fetch implementation (injectable for tests).
 */
export const createGoogleDriveCloud = (auth: GoogleAuth, fetchFn: typeof fetch = fetch): BackupCloudPort => {
  /**
   * Sends an authorised request; renews the token once on 401 and throws for other errors.
   * @param url URL. @param init Request options.
   */
  const call = async (url: string, init: RequestInit = {}): Promise<Response> => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const headers = { ...(init.headers as Record<string, string> | undefined), Authorization: `Bearer ${await auth.accessToken()}` };
      const res = await fetchFn(url, { ...init, headers });
      if (res.status === 401 && attempt === 0) { await auth.renewToken(); continue; }
      if (!res.ok) throw driveError(res.status);
      return res;
    }
    throw driveError(401);
  };

  /** All files of the app folder, over all result pages. */
  const listFiles = async (): Promise<DriveFile[]> => {
    const all: DriveFile[] = [];
    let pageToken: string | undefined;
    do {
      const page = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const res = (await (await call(`${API}?spaces=appDataFolder&fields=nextPageToken,files(id,name)&pageSize=1000${page}`)).json()) as FileList;
      all.push(...res.files);
      pageToken = res.nextPageToken;
    } while (pageToken);
    return all;
  };

  /**
   * Id of the file with this name, or null.
   * @param name File name.
   */
  const findId = async (name: string): Promise<string | null> => (await listFiles()).find((f) => f.name === name)?.id ?? null;

  let lastUser: GoogleUser | null = null;

  return {
    async signIn() {
      lastUser = await auth.signIn();
      return lastUser.email;
    },
    signOut: () => auth.signOut(),
    signedInName: () => (lastUser ? { firstName: lastUser.givenName, lastName: lastUser.familyName } : null),

    /** Names of all backup files. */
    async list() {
      return (await listFiles()).map((f) => f.name);
    },

    /** Creates the file (metadata first) if needed, then uploads the bytes as its content. */
    async upload(name, data) {
      let id = await findId(name);
      const created = !id;
      if (!id) {
        const created = await call(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, parents: ['appDataFolder'] }),
        });
        id = ((await created.json()) as { id: string }).id;
      }
      try {
        await call(`${UPLOAD_API}/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(data) });
      } catch (e) {
        // An entry without content must not stay: the next run would take the name for a finished upload.
        if (created) await call(`${API}/${id}`, { method: 'DELETE' }).catch(() => undefined);
        throw e;
      }
    },

    /** Content of a file, or null when it does not exist. */
    async download(name) {
      const id = await findId(name);
      if (!id) return null;
      return new Uint8Array(await (await call(`${API}/${id}?alt=media`)).arrayBuffer());
    },

    /** Deletes a file if it exists. */
    async remove(name) {
      const id = await findId(name);
      if (id) await call(`${API}/${id}`, { method: 'DELETE' });
    },
  };
};
