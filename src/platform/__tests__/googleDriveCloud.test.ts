/** @file googleDriveCloud.test.ts — Tests the Google Drive REST client for the hidden app folder: list, create/replace, download, delete, token renewal, errors. */
import { createGoogleDriveCloud, type GoogleAuth } from '../googleDriveCloud';

type Call = { url: string; method: string; headers: Record<string, string>; body?: unknown };

/** Fake auth that hands out numbered tokens. */
const fakeAuth = (): GoogleAuth & { renewed: number } => {
  const auth = {
    renewed: 0,
    signIn: async () => ({ email: 'ali@example.com', givenName: 'Ali', familyName: 'Eskandary' }),
    signOut: async () => {},
    accessToken: async () => `token${auth.renewed}`,
    renewToken: async () => { auth.renewed += 1; },
  };
  return auth;
};

/**
 * Fake Drive: answers by method and URL; records every call.
 * @param files Initial files name → bytes. @param overrides Status per "METHOD url-part".
 */
const fakeDrive = (files: Map<string, Uint8Array>, overrides: Record<string, number> = {}) => {
  const calls: Call[] = [];
  const ids = new Map<string, string>([...files.keys()].map((n, i) => [`id${i}`, n]));
  const json = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body, arrayBuffer: async () => new ArrayBuffer(0) }) as unknown as Response;
  // fallow-ignore-next-line complexity
  const fetchFn = (async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ url, method, headers: (init.headers ?? {}) as Record<string, string>, body: init.body });
    for (const [key, status] of Object.entries(overrides)) if (`${method} ${url}`.includes(key)) return json(status, { error: { message: 'x' } });
    if (method === 'GET' && url.includes('/files?')) return json(200, { files: [...ids].map(([id, name]) => ({ id, name })) });
    if (method === 'POST') {
      const id = `id${ids.size}`;
      ids.set(id, (JSON.parse(String(init.body)) as { name: string }).name);
      return json(200, { id });
    }
    const id = /files\/([^?]+)/.exec(url)?.[1] ?? '';
    if (method === 'PATCH') { files.set(ids.get(id) as string, init.body as Uint8Array); return json(200, { id }); }
    if (method === 'DELETE') { files.delete(ids.get(id) as string); ids.delete(id); return json(204, {}); }
    const data = files.get(ids.get(id) as string) as Uint8Array;
    return { ok: true, status: 200, arrayBuffer: async () => data.slice().buffer } as unknown as Response;
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
};

const bytes = (s: string) => new TextEncoder().encode(s);

describe('createGoogleDriveCloud', () => {
  it('signIn returns the e-mail and signedInName the Google name of the last sign-in', async () => {
    const cloud = createGoogleDriveCloud(fakeAuth(), fakeDrive(new Map()).fetchFn);
    expect(cloud.signedInName()).toBeNull();
    expect(await cloud.signIn()).toBe('ali@example.com');
    expect(cloud.signedInName()).toEqual({ firstName: 'Ali', lastName: 'Eskandary' });
  });
  it('lists only the hidden app folder with the bearer token', async () => {
    const drive = fakeDrive(new Map([['snapshot.fxb', bytes('a')]]));
    const cloud = createGoogleDriveCloud(fakeAuth(), drive.fetchFn);
    expect(await cloud.list()).toEqual(['snapshot.fxb']);
    expect(drive.calls[0].url).toContain('spaces=appDataFolder');
    expect(drive.calls[0].headers.Authorization).toBe('Bearer token0');
  });
  it('creates a new file in the app folder and then uploads its content', async () => {
    const files = new Map<string, Uint8Array>();
    const drive = fakeDrive(files);
    await createGoogleDriveCloud(fakeAuth(), drive.fetchFn).upload('page-p1.fxb', bytes('bild'));
    const create = drive.calls.find((c) => c.method === 'POST') as Call;
    expect(JSON.parse(String(create.body))).toEqual({ name: 'page-p1.fxb', parents: ['appDataFolder'] });
    expect(drive.calls.find((c) => c.method === 'PATCH')?.url).toContain('uploadType=media');
    expect(new TextDecoder().decode(files.get('page-p1.fxb'))).toBe('bild');
  });
  it('replaces an existing file instead of creating a second one', async () => {
    const files = new Map([['snapshot.fxb', bytes('alt')]]);
    const drive = fakeDrive(files);
    await createGoogleDriveCloud(fakeAuth(), drive.fetchFn).upload('snapshot.fxb', bytes('neu'));
    expect(drive.calls.some((c) => c.method === 'POST')).toBe(false);
    expect(new TextDecoder().decode(files.get('snapshot.fxb'))).toBe('neu');
  });
  it('downloads a file and returns null for an unknown name', async () => {
    const cloud = createGoogleDriveCloud(fakeAuth(), fakeDrive(new Map([['snapshot.fxb', bytes('daten')]])).fetchFn);
    expect(new TextDecoder().decode((await cloud.download('snapshot.fxb')) as Uint8Array)).toBe('daten');
    expect(await cloud.download('fehlt.fxb')).toBeNull();
  });
  it('deletes a file', async () => {
    const files = new Map([['page-p1.fxb', bytes('x')]]);
    await createGoogleDriveCloud(fakeAuth(), fakeDrive(files).fetchFn).remove('page-p1.fxb');
    expect(files.size).toBe(0);
  });
  it('renews an expired token once and retries', async () => {
    const auth = fakeAuth();
    let first = true;
    const drive = fakeDrive(new Map());
    const fetchFn = (async (url: string, init?: RequestInit) => {
      if (first) { first = false; return { ok: false, status: 401, json: async () => ({}) } as Response; }
      return drive.fetchFn(url, init);
    }) as typeof fetch;
    expect(await createGoogleDriveCloud(auth, fetchFn).list()).toEqual([]);
    expect(auth.renewed).toBe(1);
  });
  it('reports a full Drive in German', async () => {
    const cloud = createGoogleDriveCloud(fakeAuth(), fakeDrive(new Map(), { 'POST ': 403 }).fetchFn);
    await expect(cloud.upload('snapshot.fxb', bytes('x'))).rejects.toThrow('Google Drive ist voll oder der Zugriff wurde verweigert.');
  });
});

describe('createGoogleDriveCloud: interrupted upload', () => {
  it('failed_content_upload_removes_the_empty_entry_so_it_is_not_skipped_later', async () => {
    const files = new Map<string, Uint8Array>();
    const drive = fakeDrive(files, { PATCH: 500 });
    const cloud = createGoogleDriveCloud(fakeAuth(), drive.fetchFn);
    await expect(cloud.upload('page-p1.fxb', bytes('bild'))).rejects.toBeTruthy();
    expect(drive.calls.some((c) => c.method === 'DELETE')).toBe(true);
    expect(await cloud.list()).not.toContain('page-p1.fxb');
  });
});
