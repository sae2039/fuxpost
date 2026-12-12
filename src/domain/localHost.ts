/** @file localHost.ts — Tells whether a host lies in the own network (loopback, private IPv4, link-local, *.local or a single-label name). */

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/**
 * Splits a dotted IPv4 address into its four numbers; null when it is none.
 * @param host Host without port.
 */
const ipv4Parts = (host: string): number[] | null => {
  const m = IPV4.exec(host);
  if (!m) return null;
  const parts = m.slice(1).map(Number);
  return parts.every((p) => p <= 255) ? parts : null;
};

/**
 * True for a private, loopback or link-local IPv4 address.
 * @param host Host without port.
 */
export const isPrivateIpv4 = (host: string): boolean => {
  const p = ipv4Parts(host);
  if (!p) return false;
  const [a, b] = p;
  return a === 10 || a === 127 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31) || (a === 169 && b === 254);
};

/**
 * True when the host is reachable only inside the own network: private IPv4, localhost, *.local or a name without dots.
 * @param host Host without port, e.g. from new URL(..).hostname.
 */
export const isLocalHost = (host: string): boolean => {
  const h = host.trim().toLowerCase();
  if (!h) return false;
  if (ipv4Parts(h)) return isPrivateIpv4(h);
  if (h === 'localhost' || h === '[::1]' || h.endsWith('.local')) return true;
  return /^[a-z0-9-]+$/.test(h);
};

/**
 * Host part of an http(s) URL; null when the URL cannot be read.
 * @param url Address as typed.
 */
export const urlHost = (url: string): string | null => {
  const m = /^https?:\/\/(?:[^@/?#]*@)?(\[[^\]]*\]|[^:/?#]+)/i.exec(url.trim());
  return m ? m[1] : null;
};
