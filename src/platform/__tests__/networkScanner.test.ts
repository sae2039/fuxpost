/** @file networkScanner.test.ts — Tests the eSCL network scanner adapter: discovery in the own /24 network and one scan job. */
import { createNetworkScanner } from '../expo/networkScanner';
import { FakeFiles } from '../fakes';
import { UserError } from '../../domain/userError';

const CAPS = '<scan:ScannerCapabilities><pwg:MakeAndModel>HP DeskJet 2600 series</pwg:MakeAndModel></scan:ScannerCapabilities>';

type Call = { url: string; method: string; body?: string };

/**
 * Fetch fake of a network with one eSCL scanner at 192.168.1.50.
 * @param calls Recorded calls.
 */
const lanFetch = (calls: Call[]): typeof fetch =>
  (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: typeof init.body === 'string' ? init.body : undefined });
    if (!url.startsWith('http://192.168.1.50/')) throw new TypeError('Network request failed');
    if (url.endsWith('/eSCL/ScannerCapabilities')) return { ok: true, status: 200, text: async () => CAPS } as Response;
    if (url.endsWith('/eSCL/ScanJobs') && init.method === 'POST') {
      return { ok: true, status: 201, headers: { get: (h: string) => (h.toLowerCase() === 'location' ? 'http://192.168.1.50/eSCL/ScanJobs/1' : null) } } as unknown as Response;
    }
    if (url === 'http://192.168.1.50/eSCL/ScanJobs/1/NextDocument') return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer } as Response;
    return { ok: false, status: 404 } as Response;
  }) as unknown as typeof fetch;

describe('createNetworkScanner', () => {
  it('findet_scanner_im_eigenen_netz', async () => {
    const calls: Call[] = [];
    const scanner = createNetworkScanner(lanFetch(calls), new FakeFiles(), async () => '192.168.1.23');
    expect(await scanner.discover()).toEqual([{ host: '192.168.1.50', name: 'HP DeskJet 2600 series' }]);
    expect(calls.some((c) => c.url.startsWith('http://192.168.1.23/'))).toBe(false);
  });
  it('ohne_wlan_ip_leer', async () => {
    const scanner = createNetworkScanner(lanFetch([]), new FakeFiles(), async () => null);
    expect(await scanner.discover()).toEqual([]);
  });
  it('scannt_eine_seite', async () => {
    const calls: Call[] = [];
    const files = new FakeFiles();
    const scanner = createNetworkScanner(lanFetch(calls), files, async () => '192.168.1.23');
    const path = await scanner.scan('192.168.1.50');
    const post = calls.find((c) => c.method === 'POST');
    expect(post?.url).toBe('http://192.168.1.50/eSCL/ScanJobs');
    expect(post?.body).toContain('image/jpeg');
    expect(path.startsWith('file://store/scan-')).toBe(true);
    expect([...(files.contents.get(path) ?? [])]).toEqual([1, 2, 3]);
  });
  it('loescht_den_auftrag_nach_dem_scan', async () => {
    const calls: Call[] = [];
    await createNetworkScanner(lanFetch(calls), new FakeFiles(), async () => null).scan('192.168.1.50');
    expect(calls.at(-1)).toEqual({ url: 'http://192.168.1.50/eSCL/ScanJobs/1', method: 'DELETE', body: undefined });
  });
  it('loescht_den_auftrag_auch_nach_fehler', async () => {
    const calls: Call[] = [];
    const base = lanFetch(calls);
    const failing = (async (url: string, init?: RequestInit) => (url.endsWith('/NextDocument') ? (calls.push({ url, method: 'GET' }), { ok: false, status: 503 } as Response) : base(url, init))) as unknown as typeof fetch;
    const e = await createNetworkScanner(failing, new FakeFiles(), async () => null).scan('192.168.1.50').then(() => null, (err: unknown) => err);
    expect((e as UserError).key).toBe('scanner.failed');
    expect(calls.some((c) => c.method === 'DELETE' && c.url === 'http://192.168.1.50/eSCL/ScanJobs/1')).toBe(true);
  });
  it('folgt_keinem_fremden_location_header', async () => {
    const calls: Call[] = [];
    const evil = (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, method: init.method ?? 'GET' });
      if (init.method === 'POST') return { ok: true, status: 201, headers: { get: () => 'http://attacker.example.com/eSCL/ScanJobs/1' } } as unknown as Response;
      return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([9]).buffer } as Response;
    }) as unknown as typeof fetch;
    const e = await createNetworkScanner(evil, new FakeFiles(), async () => null).scan('192.168.1.50').then(() => null, (err: unknown) => err);
    expect((e as UserError).key).toBe('scanner.failed');
    expect(calls.some((c) => c.url.includes('attacker.example.com'))).toBe(false);
  });
  it('nimmt_nur_eine_adresse_im_eigenen_netz', async () => {
    for (const bad of ['x.com/pfad', 'user@192.168.1.50', '192.168.1.50/../x', '8.8.8.8', 'scanner.example.com']) {
      const calls: Call[] = [];
      const e = await createNetworkScanner(lanFetch(calls), new FakeFiles(), async () => null).scan(bad).then(() => null, (err: unknown) => err);
      expect((e as UserError).key).toBe('scanner.badHost');
      expect(calls).toEqual([]);
    }
  });
  it('scanner_antwortet_nicht', async () => {
    const scanner = createNetworkScanner(lanFetch([]), new FakeFiles(), async () => '192.168.1.23');
    const e = await scanner.scan('10.0.0.9').then(() => null, (err: unknown) => err);
    expect(e).toBeInstanceOf(UserError);
    expect((e as UserError).key).toBe('scanner.unreachable');
    expect((e as UserError).vars).toEqual({ host: '10.0.0.9' });
  });
});
