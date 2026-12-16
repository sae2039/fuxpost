# Fuxpost

Fuxpost ist eine React-Native-App (Expo). Sie fotografiert Briefe, erklärt sie in einfachen Worten, erinnert an Fristen und schreibt Antworten im DIN-5008-Format.

## Aufbau

- **Local first:** Briefe, Seitenbilder, Profil und Einstellungen liegen nur auf dem Handy, in einer mit SQLCipher verschlüsselten SQLite-Datenbank. Den Schlüssel verwahrt Keychain bzw. Keystore (`expo-secure-store`).
- **Texterkennung auf dem Gerät:** ML Kit. Im Datenschutz-Modus ersetzt die App vor dem Senden den eigenen Namen und die Anschrift aus dem Profil, E-Mail, Telefon, IBAN, BIC, Kartennummern, Kunden- und Vertragsnummern, Steuer-ID, Sozialversicherungsnummer und Geburtsdatum durch Platzhalter wie `[NAME_1]`. Die Antwort der KI setzt sie danach auf dem Handy wieder mit den echten Werten zusammen.
- **Eigene KI, kein Fuxpost-Server:** Jeder Nutzer verbindet in der App sein eigenes Modell (Groq, Mistral, OpenAI, Google Gemini, Anthropic Claude oder einen eigenen OpenAI-kompatiblen Server wie Ollama); Groq, Gemini und Mistral gehen mit einem kostenlosen Schlüssel (mit Tageslimit). Der API-Schlüssel liegt in Keychain bzw. Keystore, nie in der Datenbank; in die Sicherung kommt er nur im verschlüsselten Snapshot, damit die KI-Verbindung nach dem Wiederherstellen sofort wieder läuft. Ohne Verbindung warten neue Briefe, bis eine eingerichtet ist.
- **In der App gerechnet:** Ampel, Fristen, Erinnerungen, Ordner-Lernen und Doppelzahlungs-Schutz. Die KI liefert nur Fakten und Texte.
- **Anmeldung ohne Server:** Beim ersten Start steht die Anmeldung (Sprachwahl inklusive): E-Mail und Passwort mit Registrierung oder Google. Das Konto lebt nur auf dem Handy (scrypt-Hash im Keychain/Keystore). Danach führt ein Assistent durch Angaben (Vorname, Nachname, Straße, PLZ, Ort), Unterschrift und KI-Verbindung; Unterschrift und KI haben „Später“. Bei normalen Starts bleibt man angemeldet (die PIN-/Biometrie-Sperre gilt weiter); „Abmelden“ im Profil bringt die Anmeldung zurück, die Daten bleiben verschlüsselt auf dem Handy.
- **Automatische Sicherung (freiwillig):** verschlüsselt mit AES-256-GCM. Den Schlüssel leitet scrypt aus dem Sicherungspasswort ab (Zufalls-Salt im Kopf jeder Datei); Google, Cloud-Anbieter und Fuxpost können nichts lesen. Ziele: verstecktes App-Verzeichnis des eigenen Google Drive (`drive.appdata`, nach der Google-Anmeldung vorgewählt), ein Sync-Ordner (Android, z. B. OneDrive, Nextcloud, Dropbox) oder WebDAV. Dazu gibt es einen Datei-Export als Fallback. Auf einem neuen Handy: Anmeldeseite → „Aus Sicherung wiederherstellen“.
- Firebase wird nicht verwendet.

Schichten: `src/domain` (reine Regeln) → `src/data` (Repository) → `src/platform` (Geräte-Ports, Expo-Adapter, Fakes) → `src/services` → `src/state` (zustand) → `src/ui`.

## Starten

```bash
npm install
npx expo prebuild
npx expo run:android   # oder: npx expo run:ios
```

Die App braucht einen Dev-Build (kein Expo Go), weil sie native Module nutzt: Kamera, Dokumentenscanner, ML Kit, SQLCipher und PDF-Seiten.

## Scannen mit WLAN-Scanner

Unter **Brief hinzufügen → Kamera → Netzwerk-Scanner** sucht Fuxpost im eigenen WLAN nach Scannern mit eSCL (AirScan/Mopria, z. B. HP DeskJet 2600-Serie) und scannt direkt. Wird der Scanner nicht gefunden, die IP-Adresse von Hand eintragen (steht im Drucker-Menü oder in der Router-Übersicht). Die Verbindung läuft nur im lokalen Netz über HTTP.

## KI verbinden

In der App unter **Profil → KI-Verbindung** (oder im letzten Schritt der Einrichtung) Anbieter wählen, eigenen API-Schlüssel eintragen, Modell wählen und „Verbindung testen“ tippen. Der Test schickt einen erfundenen Musterbrief ohne echte Daten.

### Kostenlos starten (ohne bezahlten KI-Zugang)

Wer keinen bezahlten KI-Zugang hat, wählt oben im Assistenten unter „Kostenlos starten“ einen der Anbieter mit Gratis-Tarif: **Groq**, **Google Gemini** oder **Mistral**. Das geht in drei Schritten, eine Kreditkarte ist nicht nötig:

1. Beim Anbieter ein Konto anlegen.
2. Mit „Schlüssel holen“ die Schlüssel-Seite des Anbieters öffnen und einen Schlüssel erstellen.
3. Den Schlüssel in der App einfügen und „Verbindung testen“ tippen.

Einschränkungen der Gratis-Tarife: Es gibt ein Tageslimit. Ist es erreicht, warten neue Briefe, bis der Anbieter wieder Anfragen annimmt. Bei Gemini und Mistral dürfen die Anbieter im Gratis-Tarif Eingaben nutzen (Gemini zur Verbesserung ihrer Produkte, Mistral laut Recherche zum Training); bei Groq die Datenschutzbedingungen des Anbieters prüfen. Der Datenschutz-Modus, der Namen und Kennnummern vor dem Senden durch Platzhalter ersetzt, schaltet sich bei der ersten Verbindung ein. Die Angaben zu den Tarifen ändern sich beim Anbieter; die Modellliste fragt die App live beim Anbieter ab.

## Google-Anmeldung und Sicherung in Google Drive einrichten (einmalig, für Entwickler)

Die Google-Anmeldung und die Sicherung in Google Drive brauchen ein Google-Cloud-Projekt. Ohne diese Schritte läuft die App trotzdem: E-Mail-Anmeldung, Sync-Ordner, WebDAV und Datei-Export gehen ohne Google; nur „Mit Google anmelden“ und die Google-Drive-Sicherung schlagen fehl.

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

### DEVELOPER_ERROR beheben

Zeigt die App beim Einrichten der Sicherung „Google kennt diese App-Version noch nicht (DEVELOPER_ERROR)“, passt die Anmeldung in der Google Cloud Console nicht zur installierten App:

1. Fehlt `.env` mit `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, meldet die App „Die Google-Client-ID fehlt“. Datei anlegen und neu bauen (`npx expo run:android`); Expo liest `.env` nur beim Bauen.
2. SHA-1 des Schlüssels ermitteln, mit dem die App signiert ist. Für den Debug-Build:
   `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android -keypass android`
3. In der Google Cloud Console unter **Anmeldedaten** eine OAuth-Client-ID vom Typ **Android** mit Paketname `app.fuxpost` und genau diesem SHA-1 anlegen (für Release-Build und Play-Store-Signatur je eine weitere).
4. Die Web-Client-ID (nicht die Android-ID) gehört in `.env`. Danach App neu bauen.

So funktioniert die Sicherung:
- Fuxpost sichert einige Sekunden nach jeder Änderung, beim Wechsel in den Hintergrund, beim Start und sobald das Handy wieder online ist.
- Eine Datei `snapshot.fxb` enthält Briefe, Absender, Verlauf, Profil und Einstellungen. Dazu kommt je Seitenbild eine Datei `page-<id>.fxb`. Alle Dateien sind verschlüsselt.
- Nach „Alle Daten löschen“ ist der Schlüssel auf dem Handy weg. Das leere Handy überschreibt die Sicherung also nicht.
- Auf einem neuen Handy: auf der Anmeldeseite „Aus Sicherung wiederherstellen“ wählen, Ort der Sicherung (Google Drive, Ordner, WebDAV oder Datei) angeben und das Sicherungspasswort eingeben. Wer sich mit Google anmeldet und dort schon eine Sicherung hat, kommt direkt zur Passwort-Abfrage.
- Fester Sicherungsordner (Android): Einmal in Profil → Schutz „Ordner festlegen“ wählen (der Wähler öffnet in `Documents/FuxPost`). Dort liegt eine zweite, verschlüsselte Kopie, die beim Löschen der App bleibt. Beim Wiederherstellen öffnet „Ordner“ den Wähler wieder genau dort. Nur „Konto löschen“ entfernt Cloud-Kopie und beide lokalen Ordner.
- Das Sicherungspasswort ist nirgends gespeichert. Wer es vergisst, kann die Sicherung nicht mehr lesen. Sicherungen im alten Format mit 12 Wörtern liest die App nicht mehr; die erste neue Sicherung ersetzt sie.

## Tests

```bash
npm test
```

`npm test` führt zuerst `tsc --noEmit` aus und dann Jest. Geprüft werden Domänenregeln, Repository (sql.js), Services, KI-Adapter und Oberfläche (Testing Library mit Fakes für alle Geräte-Ports). Kamera, ML Kit, Druck und Biometrie musst du auf echter Hardware von Hand testen.
