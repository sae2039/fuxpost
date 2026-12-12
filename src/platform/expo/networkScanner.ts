/** @file networkScanner.ts — Scanners in the own Wi-Fi over eSCL (AirScan): finds them by asking every host of the /24 network, then scans one page. */
import type { FilePort, NetworkScannerPort, FoundScanner } from '../ports';
import { parseScannerName, scanSettingsXml, subnetHosts } from '../../domain/escl';
import { UserError } from '../../domain/userError';
import { isLocalHost } from '../../domain/localHost';

const PROBE_TIMEOUT_MS = 1500;
const SCAN_TIMEOUT_MS = 60_000;

/**
 * fetch with a time limit; a timeout rejects like a network error.
 * @param fetchFn fetch. @param url URL. @param init Options. @param ms Time limit.
 */
const fetchWithin = async (fetchFn: typeof fetch, url: string, init: RequestInit, ms: number): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Asks one host for its eSCL capabilities; null when it is no scanner.
 * @param fetchFn fetch. @param host IP address.
 */
const probe = async (fetchFn: typeof fetch, host: string): Promise<FoundScanner | null> => {
  try {
    const res = await fetchWithin(fetchFn, `http://${host}/eSCL/ScannerCapabilities`, {}, PROBE_TIMEOUT_MS);
    if (!res.ok) return null;
    return { host, name: parseScannerName(await res.text()) ?? host };
  } catch {
    return null;
  }
};

/**
 * Creates the network scanner.
 * @param fetchFn fetch. @param files Where scanned pages are stored. @param ownIp The phone's Wi-Fi address, or null.
 */
export const createNetworkScanner = (fetchFn: typeof fetch, files: FilePort, ownIp: () => Promise<string | null>): NetworkScannerPort => ({
  /** All eSCL scanners of the own /24 network. */
  async discover() {
    const ip = await ownIp();
    if (!ip) return [];
    const found = await Promise.all(subnetHosts(ip).map((h) => probe(fetchFn, h)));
    return found.filter((s): s is FoundScanner => s !== null);
  },

  /** Starts a job, downloads the page, stores it and deletes the job again; errors become messages for the user. */
  async scan(input) {
    const host = input.trim();
    if (!isScannerAddress(host)) throw new UserError('scanner.badHost');
    const base = `http://${host}`;
    let job: Response;
    try {
      job = await fetchWithin(fetchFn, `${base}/eSCL/ScanJobs`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: scanSettingsXml() }, SCAN_TIMEOUT_MS);
    } catch {
      throw new UserError('scanner.unreachable', { host });
    }
    const jobUrl = jobUrlOn(base, job.ok ? job.headers.get('location') : null);
    if (!jobUrl) throw new UserError('scanner.failed');
    try {
      const page = await fetchWithin(fetchFn, `${jobUrl}/NextDocument`, {}, SCAN_TIMEOUT_MS);
      if (!page.ok) throw new Error(String(page.status));
      return await files.write(`scan-${Date.now()}.jpg`, new Uint8Array(await page.arrayBuffer()));
    } catch {
      throw new UserError('scanner.failed');
    } finally {
      await fetchWithin(fetchFn, jobUrl, { method: 'DELETE' }, PROBE_TIMEOUT_MS).catch(() => undefined);
    }
  },
});

/**
 * True for an address the user may type: a host in the own network, optionally with a port; no path, user or query.
 * @param host Trimmed input.
 */
const isScannerAddress = (host: string): boolean => {
  const m = /^([a-z0-9.-]+)(?::\d{1,5})?$/i.exec(host);
  return m !== null && isLocalHost(m[1]);
};

/**
 * The job URL from the Location header, only on the scanner itself; null otherwise.
 * @param base http://host[:port] of the scanner. @param location Header value.
 */
const jobUrlOn = (base: string, location: string | null): string | null => {
  if (!location) return null;
  const url = location.startsWith('/') ? `${base}${location}` : location;
  if (!url.toLowerCase().startsWith(`${base.toLowerCase()}/`)) return null;
  return url.replace(/\/+$/, '');
};
