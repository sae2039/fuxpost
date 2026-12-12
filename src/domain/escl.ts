/** @file escl.ts — eSCL (AirScan / Mopria) helpers for network scanners: scan settings, scanner name, hosts of the own network. */

/** A4 at 300 dpi, colour, JPEG from the glass (sizes in 1/300 inch as eSCL expects). */
export const scanSettingsXml = (): string => `<?xml version="1.0" encoding="UTF-8"?>
<scan:ScanSettings xmlns:scan="http://schemas.hp.com/imaging/escl/2011/05/03" xmlns:pwg="http://www.pwg.org/schemas/2010/12/sm">
<pwg:Version>2.0</pwg:Version>
<pwg:ScanRegions><pwg:ScanRegion><pwg:ContentRegionUnits>escl:ThreeHundredthsOfInches</pwg:ContentRegionUnits><pwg:XOffset>0</pwg:XOffset><pwg:YOffset>0</pwg:YOffset><pwg:Width>2480</pwg:Width><pwg:Height>3508</pwg:Height></pwg:ScanRegion></pwg:ScanRegions>
<pwg:InputSource>Platen</pwg:InputSource>
<scan:ColorMode>RGB24</scan:ColorMode>
<scan:XResolution>300</scan:XResolution>
<scan:YResolution>300</scan:YResolution>
<pwg:DocumentFormat>image/jpeg</pwg:DocumentFormat>
<scan:DocumentFormatExt>image/jpeg</scan:DocumentFormatExt>
</scan:ScanSettings>`;

/**
 * Reads the model name from ScannerCapabilities; null when it is missing.
 * @param xml Capabilities XML.
 */
export const parseScannerName = (xml: string): string | null => {
  const m = /<pwg:MakeAndModel>([^<]*)<\/pwg:MakeAndModel>/.exec(xml);
  return m ? m[1].trim() || null : null;
};

/**
 * All other hosts of the own /24 network ("192.168.1.23" → .1 … .254 without .23); [] for an invalid address.
 * @param ip Own IPv4 address.
 */
export const subnetHosts = (ip: string): string[] => {
  const parts = ip.trim().split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return [];
  const prefix = parts.slice(0, 3).join('.');
  const own = Number(parts[3]);
  const hosts: string[] = [];
  for (let i = 1; i <= 254; i += 1) if (i !== own) hosts.push(`${prefix}.${i}`);
  return hosts;
};
