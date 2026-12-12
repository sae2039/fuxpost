/** @file de.ts — German texts, the source of every message key; all other languages translate these keys. */

export const de = {
  'backup.notConfigured': 'Die Sicherung ist in dieser App-Version noch nicht eingerichtet. Die Google-Client-ID fehlt.',
  'backup.developerError': 'Google kennt diese App-Version noch nicht (DEVELOPER_ERROR). Lösung: In der Google Cloud Console eine Android-OAuth-Client-ID für das Paket app.fuxpost mit dem SHA-1 des Signaturschlüssels anlegen und die Web-Client-ID in .env eintragen. Danach die App neu bauen.',
  'backup.playServices': 'Auf diesem Handy fehlen die Google-Play-Dienste oder sie sind veraltet. Bitte im Play Store aktualisieren.',
  'scanner.unreachable': 'Der Scanner {host} antwortet nicht. Ist er eingeschaltet und im selben WLAN?',
  'scanner.failed': 'Der Scanner hat die Seite nicht geliefert. Liegt ein Blatt auf dem Glas?',
  'ai.auth': 'Der API-Schlüssel wurde abgelehnt. Prüfe ihn beim Anbieter.',
  'ai.model': 'Dieses Modell kennt der Anbieter nicht. Wähle ein anderes.',
  'ai.network': 'Keine Verbindung zum Anbieter. Prüfe Internet und Adresse.',
  'ai.timeout': 'Der Anbieter hat zu lange gebraucht. Versuch es gleich noch einmal.',
  'ai.rate': 'Zu viele Anfragen oder Guthaben aufgebraucht. Warte kurz oder prüfe dein Konto.',
  'ai.server': 'Beim Anbieter ist gerade ein Fehler aufgetreten.',
  'ai.invalid': 'Die Antwort passt nicht zum erwarteten Format. Versuch ein anderes Modell.',
  'ai.noConnection': 'Noch keine KI verbunden.',
};
