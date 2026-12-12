/** @file networkScanner.ts — Scanners in the own Wi-Fi over eSCL (AirScan): finds them by asking every host of the /24 network, then scans one page. */
import type { FilePort, NetworkScannerPort, FoundScanner } from '../ports';
import { parseScannerName, scanSettingsXml, subnetHosts } from '../../domain/escl';
import { UserError } from '../../domain/userError';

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

  /** Starts a job, downloads the page and stores it; errors become messages for the user. */
  async scan(host) {
    const base = `http://${host.trim()}`;
    let job: Response;
    try {
      job = await fetchWithin(fetchFn, `${base}/eSCL/ScanJobs`, { method: 'POST', headers: { 'Content-Type': 'text/xml' }, body: scanSettingsXml() }, SCAN_TIMEOUT_MS);
    } catch {
      throw new UserError('scanner.unreachable', { host: host.trim() });
    }
    const location = job.ok ? job.headers.get('location') : null;
    if (!location) throw new UserError('scanner.failed');
    const jobUrl = location.startsWith('http') ? location : `${base}${location}`;
    try {
      const page = await fetchWithin(fetchFn, `${jobUrl.replace(/\/+$/, '')}/NextDocument`, {}, SCAN_TIMEOUT_MS);
      if (!page.ok) throw new Error(String(page.status));
      return await files.write(`scan-${Date.now()}.jpg`, new Uint8Array(await page.arrayBuffer()));
    } catch {
      throw new UserError('scanner.failed');
    }
  },
});
