# Fuxpost

Fuxpost ist eine React-Native-App (Expo). Sie fotografiert Briefe, erklärt sie in einfachen Worten, erinnert an Fristen und schreibt Antworten im DIN-5008-Format.

## Aufbau

- **Local first:** Briefe, Seitenbilder, Profil und Einstellungen liegen nur auf dem Handy, in einer mit SQLCipher verschlüsselten SQLite-Datenbank. Den Schlüssel verwahrt Keychain bzw. Keystore (`expo-secure-store`).
- **Texterkennung auf dem Gerät:** ML Kit. Im Datenschutz-Modus werden IBAN, Steuer-ID, Sozialversicherungsnummer und Geburtsdatum vor der Analyse lokal geschwärzt.
- **Ein zustandsloser EU-Proxy** (`proxy/`) bietet nur `POST /v1/analyze` an. Er reicht den geschwärzten Text an ein OpenAI-kompatibles Modell weiter (`store: false`, strenges JSON-Schema) und speichert nichts.
- **In der App gerechnet:** Ampel, Fristen, Erinnerungen, Ordner-Lernen und Doppelzahlungs-Schutz. Die KI liefert nur Fakten und Texte.
- **Automatische Sicherung (freiwillig):** verschlüsselt mit AES-256-GCM in den versteckten App-Ordner des eigenen Google Drive (`drive.appdata`). Den Schlüssel bildet ein Wiederherstellungscode aus 12 Wörtern, den nur der Nutzer kennt. Google und Fuxpost können die Sicherung nicht lesen.
- Firebase wird nicht verwendet.

Schichten: `src/domain` (reine Regeln) → `src/data` (Repository) → `src/platform` (Geräte-Ports, Expo-Adapter, Fakes) → `src/services` → `src/state` (zustand) → `src/ui`.

## Starten

```bash
npm install
npx expo prebuild
npx expo run:android   # oder: npx expo run:ios
```

Die App braucht einen Dev-Build (kein Expo Go), weil sie native Module nutzt: Dokumentenscanner, ML Kit, SQLCipher und PDF-Seiten.

Adresse des Proxys für die App, z. B. in `.env`:

```
EXPO_PUBLIC_PROXY_URL=https://proxy.example.eu
EXPO_PUBLIC_PROXY_TOKEN=<derselbe Wert wie PROXY_TOKEN am Proxy>
```

## Sicherung in Google Drive einrichten (einmalig, für Entwickler)

Die Sicherung braucht eine Google-Anmeldung. Ohne diese Schritte läuft die App trotzdem, nur „Automatische Sicherung einrichten“ schlägt fehl.

1. In der [Google Cloud Console](https://console.cloud.google.com/) ein Projekt anlegen und die **Google Drive API** aktivieren.
2. **OAuth-Zustimmungsbildschirm:** Typ „Extern“, Bereich `https://www.googleapis.com/auth/drive.appdata` hinzufügen. Solange die App im Testmodus ist, die eigenen Google-Konten als Testnutzer eintragen.
3. **Anmeldedaten → OAuth-Client-ID** zweimal anlegen:
   - Typ **Android**: Paketname `app.fuxpost`, dazu der SHA-1-Fingerabdruck des Signaturschlüssels. Für den Debug-Build zeigt ihn `cd android && ./gradlew signingReport` nach `npx expo prebuild`.
   - Typ **Webanwendung**: Seine Client-ID braucht die App.
4. In `.env` eintragen:

```
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<client-id der Webanwendung>.apps.googleusercontent.com
```

Für iOS zusätzlich eine OAuth-Client-ID vom Typ iOS anlegen und das Plugin in `app.json` eintragen: `["@react-native-google-signin/google-signin", { "iosUrlScheme": "com.googleusercontent.apps.<id>" }]`.

So funktioniert die Sicherung:
- Fuxpost sichert einige Sekunden nach jeder Änderung, beim Wechsel in den Hintergrund, beim Start und sobald das Handy wieder online ist.
- Eine Datei `snapshot.fxb` enthält Briefe, Absender, Verlauf, Profil und Einstellungen. Dazu kommt je Seitenbild eine Datei `page-<id>.fxb`. Alle Dateien sind verschlüsselt.
- Nach „Alle Daten löschen“ ist der Schlüssel auf dem Handy weg. Das leere Handy überschreibt die Sicherung also nicht.
- Auf einem neuen Handy: beim ersten Start „Aus Sicherung wiederherstellen“ wählen und die 12 Wörter eingeben.

## Proxy

```bash
UPSTREAM_URL=https://api.example.eu/v1 UPSTREAM_MODEL=<modell> UPSTREAM_KEY=<schlüssel> PROXY_TOKEN=<app-token> PORT=8787 npm run proxy
```

Einzelheiten stehen in `proxy/README.md`. Der Proxy sollte in der EU laufen, und mit dem Modellanbieter sollte ein Vertrag zur Auftragsverarbeitung (AVV) bestehen.

## Tests

```bash
npm test
```

`npm test` führt zuerst `tsc --noEmit` aus und dann Jest. Geprüft werden Domänenregeln, Repository (sql.js), Services, Proxy und Oberfläche (Testing Library mit Fakes für alle Geräte-Ports). Kamera, ML Kit, Druck und Biometrie musst du auf echter Hardware von Hand testen.
