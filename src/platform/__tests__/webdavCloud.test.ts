/** @file webdavCloud.test.ts — Tests the WebDAV backup client with a fake fetch. */
import { createWebDavCloud } from '../webdavCloud';
import { UserError } from '../../domain/userError';

type Call = { url: string; method: string; headers: Record<string, string>; body?: unknown };

const multistatus = (hrefs: string[]) =>
  `<?xml version="1.0"?><d:multistatus xmlns:d="DAV:">${hrefs.map((h) => `<d:response><d:href>${h}</d:href></d:response>`).join('')}</d:multistatus>`;

const fakeFetch = (reply: (c: Call) => { status: number; text?: string; bytes?: Uint8Array }) => {
  const calls: Call[] = [];
  const fn = (async (url: string, init: RequestInit = {}) => {
    const call: Call = { url, method: init.method ?? 'GET', headers: (init.headers ?? {}) as Record<string, string>, body: init.body };
    calls.push(call);
    const r = reply(call);
    return {
      status: r.status, ok: r.status >= 200 && r.status < 300,
      text: async () => r.text ?? '', arrayBuffer: async () => (r.bytes ?? new Uint8Array(0)).buffer,
    } as unknown as Response;
  }) as unknown as typeof fetch;
  return { fn, calls };
};

describe('webdav cloud', () => {
  it('sends Basic auth and treats a trailing slash like none', async () => {
    const a = fakeFetch(() => ({ status: 207, text: multistatus(['/dav/fux/']) }));
    const b = fakeFetch(() => ({ status: 207, text: multistatus(['/dav/fux/']) }));
    await createWebDavCloud({ url: 'https://x.de/dav/fux', user: 'ali', password: 'pw' }, a.fn).list();
    await createWebDavCloud({ url: 'https://x.de/dav/fux/', user: 'ali', password: 'pw' }, b.fn).list();
    expect(a.calls[0]?.url).toBe(b.calls[0]?.url);
    expect(a.calls[0]?.headers.Authorization).toBe(`Basic ${Buffer.from('ali:pw').toString('base64')}`);
    expect(a.calls[0]?.method).toBe('PROPFIND');
    expect(a.calls[0]?.headers.Depth).toBe('1');
  });
  it('lists decoded file names and skips the folder itself, for d: and D: prefixes', async () => {
    const xml = `<D:multistatus xmlns:D="DAV:"><D:response><D:href>/dav/fux/</D:href></D:response><D:response><D:href>/dav/fux/page-1.fxb</D:href></D:response><D:response><D:href>/dav/fux/page%20%C3%A4.fxb</D:href></D:response></D:multistatus>`;
    const f = fakeFetch(() => ({ status: 207, text: xml }));
    expect(await createWebDavCloud({ url: 'https://x.de/dav/fux', user: 'u', password: 'p' }, f.fn).list()).toEqual(['page-1.fxb', 'page ä.fxb']);
  });
  it('uploads with PUT, downloads with GET and removes with DELETE; a missing file is null', async () => {
    const f = fakeFetch((c) => (c.method === 'GET' && c.url.endsWith('snapshot.fxb') ? { status: 200, bytes: new Uint8Array([7, 8]) } : c.method === 'GET' ? { status: 404 } : { status: 201 }));
    const cloud = createWebDavCloud({ url: 'https://x.de/dav', user: 'u', password: 'p' }, f.fn);
    await cloud.upload('snapshot.fxb', new Uint8Array([1]));
    expect(await cloud.download('snapshot.fxb')).toEqual(new Uint8Array([7, 8]));
    expect(await cloud.download('page-9.fxb')).toBeNull();
    await cloud.remove('snapshot.fxb');
    expect(f.calls.map((c) => c.method)).toEqual(['PUT', 'GET', 'GET', 'DELETE']);
    expect(f.calls[0]?.url).toBe('https://x.de/dav/snapshot.fxb');
  });
  it('encodes special characters in file names', async () => {
    const f = fakeFetch(() => ({ status: 201 }));
    await createWebDavCloud({ url: 'https://x.de/dav', user: 'u', password: 'p' }, f.fn).upload('a b#ä.fxb', new Uint8Array(1));
    expect(f.calls[0]?.url).toBe('https://x.de/dav/a%20b%23%C3%A4.fxb');
  });
  it('signIn checks the folder and returns the user; 401 gives backup.webdavAuth', async () => {
    const ok = fakeFetch(() => ({ status: 207, text: multistatus(['/dav/']) }));
    expect(await createWebDavCloud({ url: 'https://x.de/dav', user: 'ali', password: 'p' }, ok.fn).signIn()).toBe('ali');
    expect(ok.calls[0]?.headers.Depth).toBe('0');
    const denied = fakeFetch(() => ({ status: 401 }));
    await expect(createWebDavCloud({ url: 'https://x.de/dav', user: 'u', password: 'p' }, denied.fn).signIn()).rejects.toMatchObject({ key: 'backup.webdavAuth' });
  });
  it('maps another error status to backup.webdavFailed with the status', async () => {
    const f = fakeFetch(() => ({ status: 500 }));
    const err = await createWebDavCloud({ url: 'https://x.de/dav', user: 'u', password: 'p' }, f.fn).list().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(UserError);
    expect(err).toMatchObject({ key: 'backup.webdavFailed', vars: { status: 500 } });
  });
});
