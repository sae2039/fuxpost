/** @file withAutoBackupRules.js — Expo config plugin: Android's system backup carries only the encrypted mirror folder (fuxpost-mirror) to a new phone or a reinstall; never the database, the page images or the cache. (The public copy in Documents/FuxPost is written by the app itself, see publicMirror.ts.) */
const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const RULES = `<?xml version="1.0" encoding="utf-8"?>
<full-backup-content>
  <include domain="file" path="fuxpost-mirror"/>
</full-backup-content>
`;

const EXTRACTION_RULES = `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
  <cloud-backup>
    <include domain="file" path="fuxpost-mirror"/>
  </cloud-backup>
  <device-transfer>
    <include domain="file" path="fuxpost-mirror"/>
  </device-transfer>
</data-extraction-rules>
`;

/**
 * Turns the system backup on and points it at the two rule files.
 * @param {object} config Expo config.
 */
const withAutoBackupRules = (config) => {
  config = withAndroidManifest(config, (c) => {
    const app = c.modResults.manifest.application[0];
    app.$['android:allowBackup'] = 'true';
    app.$['android:fullBackupContent'] = '@xml/fuxpost_backup_rules';
    app.$['android:dataExtractionRules'] = '@xml/fuxpost_extraction_rules';
    return c;
  });
  return withDangerousMod(config, ['android', (c) => {
    const dir = path.join(c.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'fuxpost_backup_rules.xml'), RULES);
    fs.writeFileSync(path.join(dir, 'fuxpost_extraction_rules.xml'), EXTRACTION_RULES);
    return c;
  }]);
};

module.exports = withAutoBackupRules;
