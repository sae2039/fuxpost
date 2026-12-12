# Fuxpost

Fuxpost ist eine React-Native-App (Expo). Sie fotografiert Briefe, erklärt sie in einfachen Worten, erinnert an Fristen und schreibt Antworten im DIN-5008-Format.

## Aufbau

- **Local first:** Briefe, Seitenbilder, Profil und Einstellungen liegen nur auf dem Handy, in einer mit SQLCipher verschlüsselten SQLite-Datenbank. Den Schlüssel verwahrt Keychain bzw. Keystore (`expo-secure-store`).
- **Texterkennung auf dem Gerät:** ML Kit. Im Datenschutz-Modus werden IBAN, Steuer-ID, Sozialversicherungsnummer und Geburtsdatum vor der Analyse lokal geschwärzt.
- **Ein zustandsloser EU-Proxy** (`proxy/`) bietet nur `POST /v1/analyze` an. Er reicht den geschwärzten Text an ein OpenAI-kompatibles Modell weiter (`store: false`, strenges JSON-Schema) und speichert nichts.
- **In der App gerechnet:** Ampel, Fristen, Erinnerungen, Ordner-Lernen und Doppelzahlungs-Schutz. Die KI liefert nur Fakten und Texte.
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
