/** @file webdavCloud.ts — Backup on a WebDAV server (e.g. Nextcloud): PROPFIND/PUT/GET/DELETE with Basic auth; the password lives only in the Secure Store. */
import type { BackupCloudPort } from './ports';
import { UserError } from '../domain/userError';

type WebDavConfig = { url: string; user: string; password: string };

const HREF = /<(?:\w+:)?href>([^<]*)<\/(?:\w+:)?href>/gi;

/**
 * Basic auth header value (UTF-8 safe).
 * @param user User. @param password Password.
 */
const basic = (user: string, password: string): string => {
  const bytes = new TextEncoder().encode(`${user}:${password}`);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return `Basic ${btoa(binary)}`;
};

/**
 * Creates the WebDAV client.
 * @param cfg Folder URL, user and password. @param fetchFn fetch implementation (injectable for tests).
 */
export const createWebDavCloud = (cfg: WebDavConfig, fetchFn: typeof fetch = fetch): BackupCloudPort => {
  const base = cfg.url.trim().replace(/\/+$/, '');
  const auth = basic(cfg.user, cfg.password);

  /**
   * Sends one request; 401/403 → webdavAuth, other errors → webdavFailed; 404 is returned to the caller when allowed.
   * @param url URL. @param method HTTP method. @param extra Headers and body. @param allow404 Return the 404 response instead of throwing.
   */
  const call = async (url: string, method: string, extra: { headers?: Record<string, string>; body?: Uint8Array } = {}, allow404 = false): Promise<Response> => {
    const res = await fetchFn(url, { method, headers: { Authorization: auth, ...extra.headers }, body: extra.body as unknown as BodyInit | undefined });
    if (res.status === 401 || res.status === 403) throw new UserError('backup.webdavAuth');
    if (res.status === 404 && allow404) return res;
    if (!res.ok) throw new UserError('backup.webdavFailed', { status: res.status });
    return res;
  };

  /**
   * URL of one file.
   * @param name File name.
   */
  const fileUrl = (name: string): string => `${base}/${encodeURIComponent(name)}`;

  return {
    async signIn() {
      await call(`${base}/`, 'PROPFIND', { headers: { Depth: '0' } });
      return cfg.user;
    },
    signOut: async () => undefined,
    signedInName: () => null,

    /** Names of all files in the folder (the folder itself is skipped). */
    async list() {
      const xml = await (await call(`${base}/`, 'PROPFIND', { headers: { Depth: '1' } })).text();
      const names: string[] = [];
      for (const m of xml.matchAll(HREF)) {
        const href = (m[1] ?? '').replace(/\/+$/, '');
        const last = href.slice(href.lastIndexOf('/') + 1);
        if (!last || m[1]?.endsWith('/')) continue;
        names.push(decodeURIComponent(last));
      }
      return names;
    },

    async upload(name, data) {
      await call(fileUrl(name), 'PUT', { body: data });
    },

    async download(name) {
      const res = await call(fileUrl(name), 'GET', {}, true);
      return res.status === 404 ? null : new Uint8Array(await res.arrayBuffer());
    },

    async remove(name) {
      await call(fileUrl(name), 'DELETE', {}, true);
    },
  };
};
