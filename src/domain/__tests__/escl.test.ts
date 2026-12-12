/** @file escl.test.ts — Tests the eSCL (AirScan) helpers: scan settings XML, scanner name, subnet hosts. */
import { parseScannerName, scanSettingsXml, subnetHosts } from '../escl';

describe('scanSettingsXml', () => {
  it('a4_300dpi_farbe_jpeg', () => {
    const xml = scanSettingsXml();
    expect(xml).toContain('<scan:XResolution>300</scan:XResolution>');
    expect(xml).toContain('<scan:YResolution>300</scan:YResolution>');
    expect(xml).toContain('image/jpeg');
    expect(xml).toContain('RGB24');
    expect(xml).toContain('<pwg:Width>2480</pwg:Width>');
    expect(xml).toContain('<pwg:Height>3508</pwg:Height>');
    expect(xml).toContain('<pwg:InputSource>Platen</pwg:InputSource>');
  });
});

describe('parseScannerName', () => {
  it('liest_make_and_model', () => {
    expect(parseScannerName('<scan:ScannerCapabilities><pwg:MakeAndModel>HP DeskJet 2600 series</pwg:MakeAndModel></scan:ScannerCapabilities>')).toBe('HP DeskJet 2600 series');
  });
  it('ohne_tag_null', () => {
    expect(parseScannerName('<x/>')).toBeNull();
  });
});

describe('subnetHosts', () => {
  it('alle_hosts_ohne_eigenen', () => {
    const hosts = subnetHosts('192.168.1.23');
    expect(hosts).toHaveLength(253);
    expect(hosts).toContain('192.168.1.1');
    expect(hosts).toContain('192.168.1.254');
    expect(hosts).not.toContain('192.168.1.23');
  });
  it('ungueltige_ip_leer', () => {
    expect(subnetHosts('abc')).toEqual([]);
    expect(subnetHosts('300.1.1.1')).toEqual([]);
  });
});
