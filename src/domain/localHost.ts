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

/** Private, loopback and link-local ranges: first number, and the allowed range of the second. */
const LOCAL_RANGES: { a: number; bFrom: number; bTo: number }[] = [
  { a: 10, bFrom: 0, bTo: 255 },
  { a: 127, bFrom: 0, bTo: 255 },
  { a: 192, bFrom: 168, bTo: 168 },
  { a: 172, bFrom: 16, bTo: 31 },
  { a: 169, bFrom: 254, bTo: 254 },
];

/**
 * True for the numbers of a private, loopback or link-local IPv4 address.
 * @param parts The four numbers.
 */
const isPrivateIpv4 = ([a, b]: number[]): boolean => LOCAL_RANGES.some((r) => r.a === a && b >= r.bFrom && b <= r.bTo);

/**
 * True when the host is reachable only inside the own network: private IPv4, localhost, *.local or a name without dots.
 * @param host Host without port, e.g. from new URL(..).hostname.
 */
export const isLocalHost = (host: string): boolean => {
  const h = host.trim().toLowerCase();
  if (!h) return false;
  const parts = ipv4Parts(h);
  if (parts) return isPrivateIpv4(parts);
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
