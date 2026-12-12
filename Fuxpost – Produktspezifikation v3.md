# Fuxpost – Produktspezifikation v3

**Stand:** 12. Dezember 2026 · **Produkt:** Fuxpost (Maskottchen „Fuxi“) · **Status:** Baufertige Spezifikation (MVP → 1.0)

---

## 1. Kurzfassung

**Fuxpost** ist das persönliche Post-Büro auf dem Smartphone: Brief fotografieren, in einfachen Sätzen verstehen, Frist und Betrag prüfen, rechtzeitig erinnert werden, passend antworten oder ordentlich ablegen – **jede Hauptaufgabe in höchstens 3 Tipps**.

Diese **Version 3** erweitert und präzisiert die Produktspezifikation v2 zu einem widerspruchsfreien, direkt entwickelbaren Bauplan für die echte App. Alle Abläufe, Icons, Maskottchen-Zustände und Datenfelder sind synchron in der aktualisierten klickbaren Referenz-Demo umgesetzt (`Fuxpost – klickbare Demo.html`).

> **Rechtliche Leitplanke (gilt in jeder Funktion):** Fuxpost erklärt, strukturiert und formuliert – es bewertet keine Rechtslage, gibt keine Erfolgsprognosen ab und ersetzt keine Rechtsberatung (Rechtsdienstleistungsgesetz, RDG). Alle KI-generierten Texte sind klar gekennzeichnet (EU-KI-Verordnung, Art. 50).

### Was sich gegenüber v2 geändert hat

| Bereich | Stand in v2 | Neu / Verbessert in v3 |
| :--- | :--- | :--- |
| **Onboarding (O1–O3)** | Nicht als Screen-Ablauf spezifiziert | **Neuer Bereich O:** 3-Schritt-Schnellstart (< 30 Sek.), Musterbrief zum Sofort-Testen und *Lazy Profiling* (Adresse/Unterschrift erst beim ersten Schreiben) |
| **Icons & Maskottchen** | Einfache Dreiecks-Skizze für Fuxi, viele Karten/Listen ohne Icons | **Neues Fuxi-Design** (organisch-geometrischer Fuchskopf in 4 Zuständen) + durchgängiges **2-px-Linien-Icon-System** für alle Ordner, Quellen, Vorlagen, Status- und Versandwege |
| **Fristen & Prüfen (H1, H2)** | „Ändern“-Dialog und Quellen-Anzeige nicht ausgearbeitet | **Prüfen-&-Ändern-Sheet** mit Original-Textzitat (`quelle`), sichtbares Badge `Nicht geprüft`, Datums-Picker bei relativen Fristen, Wochenend-Hinweis + Info zur **4-Tages-Zugangsfiktion** |
| **Bezahlen & Beträge (H6)** | Jeder Betrag gleich behandelt | **Schutz vor Doppelzahlung:** Erkennung von SEPA-Lastschrift („Wird abgebucht – nicht überweisen!“) sowie Trennung von `Zu zahlen`, `Erstattung/Guthaben` und `Info-Betrag` |
| **Frag Fuxi & Sprachen (E6, E7, P3)** | Nur 3 feste Fragen in der Demo; „Was muss ich tun?“ blieb Deutsch | **Freies Fragenfeld** mit RDG-Schutzlogik, Übersetzung von „Was muss ich tun?“ in `Meine Sprache`, alle **8 Zielsprachen** inkl. RTL (Persisch, Arabisch) |
| **Original & Unterschrift (A6, P1)** | Original-PDF nur Platzhalter; Unterschrift nur Schriftart | **Original-Briefansicht** mit gelb markierten Fundstellen (`quelle` & Suche) + echtes **Touch-Zeichenfeld für die Unterschrift** (SVG) für DIN-5008-Briefe |
| **Datenschutz-Widerspruch (E3, P6)** | E3 zeigte Datenschutz-Modus im MVP, P6 stufte ihn erst auf 1.0 ein; Rohbild-Fallback umging Text-Schwärzung | **Aufgelöst:** Lokale On-Device-OCR + Schwärzung von IBAN/Steuer-ID/Geburtsdatum bereits ab **MVP**; kein ungefragter Rohbild-Versand an die KI |
| **Produkt-Architektur** | Nur grobe NFR-Tabelle | **Technischer Bauplan** (React Native / Expo, TypeScript, SQLCipher, On-Device-OCR, zustandsloser EU-Proxy) + konkrete Empfehlungen zu allen offenen Fragen |

---

## 2. Ziele, Zielgruppen und Personas

**Kernversprechen:** *„Nie wieder eine Frist verpassen – und jeden Brief verstehen.“*

### Messbare Ziele für die Testphase (10–20 Testpersonen)

1. **Geschwindigkeit:** Vom Foto bis zur fertigen Brief-Karte vergehen bei normalem Netz **höchstens 10 Sekunden**.
2. **Erkennungsqualität:** Mindestens **90 % der Fristen, Beträge und Zahlungswege** (Überweisung vs. Lastschrift vs. Erstattung) werden korrekt erkannt – gemessen gegen die Bestätigung/Korrektur der Nutzer (H2).
3. **Bedienbarkeit ohne Anleitung:** Mindestens **8 von 10 Testpersonen** schaffen ohne Hilfe: *(a)* zweiseitigen Brief scannen, *(b)* Frist bestätigen & Erinnerung setzen, *(c)* Antwort erstellen und als DIN-5008-PDF/Druck ausgeben.
4. **Null übersehene Fristen:** Jeder offene Brief mit Frist erscheint zuverlässig in „Heute zu tun“ (sortiert nach Ampel & Restzeit) und löst lokale Erinnerungen aus – auch komplett ohne Internetverbindung.

### Personas

| Persona | Lebenssituation | Was Fuxpost konkret löst | Schlüssel-Funktionen |
| :--- | :--- | :--- | :--- |
| **Reza (34)**, seit 3 Jahren in Deutschland | Spricht Alltagsdeutsch, scheitert aber an Amts- und Versicherungsdeutsch | Versteht jeden Brief sofort auf Persisch und diktiert formelle deutsche Antworten mit Rückübersetzung | O1 Sprachwahl, E6 Meine Sprache, W4 Diktieren, W6 Rückübersetzung |
| **Hanne (71)**, Rentnerin | Viel Papierpost, schlechte Augen, unsicher bei kleinen Handy-Menüs | Große, kontrastreiche Schrift, Vorlesefunktion, klare 1-Satz-Anweisung oben und maximal 3 Hauptknöpfe | E4 Brief-Karte, E8 Vorlesen, H3 Heute zu tun, H4 Erinnerungen |
| **Sara (42)**, Berufstätige Tochter | Wohnt 200 km von ihren Eltern entfernt und hilft bei Behörden- & Kassenpost | Sieht Vorgänge strukturiert mit Zeitleiste, bereitet Antworten druckfertig nach DIN 5008 vor | A3 Vorgänge, W7 DIN-5008-Vorschau, später P7 Familien-Modus |
| **Tim (28)**, Angestellter | Öffnet Briefe spät, verliert den Überblick, zahlt unnötige Mahngebühren | Sofortige Ampel-Priorisierung, GiroCode ohne IBAN-Abtippen, automatische Ablage im richtigen Ordner | E1 Auto-Scan, E5 Ampel, H6 GiroCode & Lastschrift-Check, A1 Ordner |

**Abgrenzung (Nicht im Fokus):** Buchhaltung für Unternehmen, Steuerberatung, rechtliche Einzelfallprüfung oder automatische Banküberweisungen im Hintergrund.

---

## 3. Grundprinzipien und Designsystem

### Vier Grundprinzipien für jeden Screen

1. **3-Tipp-Regel:** Scannen, Verstehen, Erinnern und Antworten brauchen vom Start-Screen aus jeweils **höchstens 3 Tipps**.
2. **Erst das Wichtigste (Above the Fold):** Jede Brief-Karte zeigt ohne Scrollen Absender, Ampel, *„Was muss ich tun?“* in einem klaren Satz sowie Frist und Betrag.
3. **Nichts ohne Bestätigung:** Die KI schlägt vor – der Nutzer bestätigt Frist, Betrag, Ordner und Antwortentwurf. Fuxpost überweist nie selbst, löscht nie ohne Rückfrage und verschickt keinen Brief ohne aktiven Tipp auf den Versandweg.
4. **Lokal zuerst (Privacy by Default):** Alle Briefe, Bilder, PDFs und Profildaten liegen verschlüsselt lokal auf dem Gerät. Sensible Nummern werden vor der KI-Analyse auf dem Handy geschwärzt; ein Cloud-Backup findet nur auf ausdrücklichen Wunsch im eigenen Cloud-Speicher statt.

### Farbsystem (Semantische Theme-Tokens)

| Token / Rolle | Hell-Modus | Dunkel-Modus | Verwendung & Kontrastregel |
| :--- | :--- | :--- | :--- |
| `--accent` (Fuchs-Orange) | `#F26B1D` | `#F26B1D` | Primär-Aktionen, Scan-FAB, aktive Schalter, Markenakzent. **Text auf `#F26B1D` ist immer Nachtblau (`#1F2A44`), nie Weiß** (Kontrast ≥ 5,4 : 1). |
| `--accent-text` | `#B8400B` | `#FF9A5C` | Akzent-Schrift und Linien-Icons auf Karten/Flächen (WCAG AA konform). |
| `--bg` (Grund) | `#FFF7EF` (Creme) | `#10141F` (Tiefnacht) | App-Hintergrund der Screens. |
| `--card` (Karte) | `#FFFFFF` | `#1A2132` | Karten, Bottom-Sheets, Tab-Leiste, Eingabefelder. |
| `--text` / `--muted` | `#1F2A44` / `#5B6475` | `#F4EFE8` / `#A9B2C3` | Primärtext (Nachtblau bzw. Creme) und Sekundärtext (jeweils ≥ 4,5 : 1). |
| `--hero` | `#1F2A44` | `#2B1D14` (Fuchsbau) | Hero-Karte „Briefe offen“ auf Start & Box „Was muss ich tun?“ auf der Brief-Karte. |
| `--tint` / `--tint-text` | `#FFE6D5` / `#8F3108` | `#3A2417` / `#FFB385` | Tönungsflächen für 46×46-px-Icon-Kacheln, Badges und aktive Filter. |
| **Ampel Rot** (`Dringend`) | Punkt `#E5484D` · Fläche `#FDE8E8` · Text `#B42318` | Punkt `#E5484D` · Fläche `#3B1A1C` · Text `#FF8A8F` | Handeln nötig, Frist unter 14 Tagen oder überfällig; Schwere-Hinweise. |
| **Ampel Gelb** (`Bald erledigen`) | Punkt `#F5A524` · Fläche `#FEF3C7` · Text `#8A4B00` | Punkt `#F5A524` · Fläche `#3A2C0E` · Text `#F5C451` | Handeln nötig, Frist ≥ 14 Tage oder ohne festes Datum. |
| **Ampel Grün** (`Nur Info` / `Erledigt`) | Punkt `#2BB673` · Fläche `#DCF5E7` · Text `#146C43` | Punkt `#2BB673` · Fläche `#12321F` · Text `#6EDBA3` | Keine Handlung erforderlich, Erstattung oder erledigter Vorgang. |

### Regeln für Hell- und Dunkel-Modus

- **Umschalten:** Direkt über den Sonnen-/Mond-Knopf oben rechts auf der Startseite oder unter `Profil › Design` (`System`, `Hell`, `Dunkel`).
- **Bewusst immer hell:** *(1)* Die **DIN-5008-Briefvorschau** stellt echtes weißes Briefpapier dar; *(2)* der **EPC-GiroCode** steht immer dunkel auf weißem Feld, damit jede Banking-Kamera ihn fehlerfrei liest.
- **Bewusst immer dunkel:** Der **Kamera-Scan-Screen (E1)** nutzt `#0F1626`, damit sich das helle Briefpapier und der orange Erkennungsrahmen maximal abheben.

### App-Icon und Maskottchen „Fuxi“ (v3 Redesign)

- **App-Icon:** Freundlicher, geometrisch-organischer Fuchskopf in Fuchs-Orange (`#F26B1D`) auf warmem Creme (`#FFF4EA`), mit dunklen Ohrspitzen (`#1F2A44`), weich geschwungener weißer Wangenmaske, lebendigen Augen mit Lichtpunkt und einem nachtblauen Brief-Abzeichen unten rechts.
  - *Symbolik:* **Fuchskopf** = schlau verstehen & erklären · **Spitze Ohren** = hört auf jede Frist · **Brief-Abzeichen** = Post im Griff.
  - *Größenstufen:* Standard (`1024–48 px`), Kompakt (`< 32 px` ohne Brief-Abzeichen und feine Innenlinien für klare Erkennbarkeit), Dunkel-Variante und Monochrome/Akzent-Variante.
- **Gezielter Einsatz von Fuxi in der App (kein Kitsch, klare Funktion):**
  1. **Start-Hero-Karte:** Fuxi hält wachsam einen Brief – signalisiert *„Ich habe deine Post im Blick“*.
  2. **Verarbeitungs-Screen (E3):** Fuxi mit Leseblick/Scan-Puls während *„Fuxi liest deinen Brief …“*.
  3. **Leer-/Erfolgszustand (H3):** Entspannter Fuxi mit grünem Häkchen bei *„Alles erledigt. Fuxi hält Wache.“*
  4. **Frag Fuxi (E7):** Kleiner Fuxi-Avatar neben den Antworten im Frage-Bereich.

### Schrift, Icon-System und Barrierefreiheit

- **Typografie:**
  - Lateinische Schriften (Deutsch, Englisch, Türkisch, Polnisch, Französisch) sowie Kyrillisch (Ukrainisch, Russisch): **Plus Jakarta Sans** (Schnitte 400, 500, 600, 700, 800).
  - Rechts-nach-links-Schriften (Persisch, Arabisch): **Vazirmatn** (automatisches `dir="rtl"` und `text-align: start`).
  - Größen-Skala: Seitentitel `28–30 px` (800), Abschnittsüberschrift `18–19 px` (800), Fließtext & Eingaben `15–16 px` (400–600, verhindert iOS-Auto-Zoom), Metadaten/Chips `12–13 px` (700), **niemals unter 12 px**.
- **2-px-Linien-Icon-System (v3):**
  - Einheitliches `24×24`-Raster, `2 px` Strichstärke, abgerundete Linienenden (`stroke-linecap="round"`, `stroke-linejoin="round"`).
  - Jede Hauptaktion, jeder der **8+2 Ordner** (Behörden, Steuern, Versicherung, Bank, Arbeit, Wohnung, Gesundheit, Auto, Gesendet, Eigene), jede **Importquelle**, jede **Vorlage**, jeder **Erledigt-Grund** und jeder **Versandweg** besitzt ein eindeutiges visuelles Icon auf einer `44×44` bis `48×48 px` Tönungskachel. Das unterstützt insbesondere Nutzer mit Leseschwäche oder geringer Deutschkenntnis (Personas Hanne & Reza).
- **Barrierefreiheit (Accessibility):**
  - Tippflächen mindestens `44 × 44 px`.
  - Ampelstatus **nie nur über Farbe**, sondern immer kombiniert mit Punkt + klarem Textwort (`Dringend`, `Bald erledigen`, `Nur Info`).
  - Vollständige `aria-label` / Screenreader-Labels für TalkBack und VoiceOver; Unterstützung für Systemeinstellungen zur Schriftvergrößerung.

---

## 4. Navigation, Screens und Sheets

Die App nutzt eine feste untere Navigation mit **4 Tabs** und einem **zentralen, erhöhten Scan-Knopf (FAB)**:

`Start` · `Archiv` · **`[ + Scannen ]`** · `Schreiben` · `Profil`

Die untere Leiste wird nur auf den vier Haupt-Tabs eingeblendet. Detail- und Arbeits-Screens (`Brief-Karte`, `Scan`, `Verarbeitung`, `Antworten`, `Neuer Brief`, `Editor`, `Gesendet`) besitzen eigene Kopf- und Fußleisten, damit keine konkurrierenden Aktionen sichtbar sind.

### Übersicht aller Screens

| Screen | Erreichbar über | Hauptinhalt | Funktionen |
| :--- | :--- | :--- | :--- |
| **Onboarding** *(neu)* | Erster App-Start | Sprachwahl, Datenschutz-/KI-Einwilligung, Sofort-Scan oder Musterbrief | O1–O3 |
| **App-Sperre** *(neu)* | App-Start / nach 5 Min. Hintergrund | Biometrie (Face ID / Fingerabdruck) oder PIN-Entsperrung | P6 |
| **Start** | Tab `Start` | Kopfzeile (Theme, Glocke, Avatar), Gruß, Hero-Karte „Briefe offen“, 3 Schnellaktionen, Liste „Heute zu tun“, Monatsrückblick | H3, H4, H7, P2, P5 |
| **Archiv** | Tab `Archiv`, Schnellaktion `Suchen` | Suchfeld (Volltext & Fragen), Direktantwort-Karte, Ordner-Chips mit Icons, Filter-Chips, Trefferliste mit Original-Zitat | A1, A4, A5, A6 |
| **Schreiben** | Tab `Schreiben` | Hero-Knopf „Neuer Brief“, offene Briefe zum Direkt-Antworten, 6 Vorlagen-Kacheln mit Icons | W1, W5, W8 |
| **Profil** | Tab `Profil`, Avatar oben rechts | Profildaten + Unterschrift-Zeichenfeld, Design-Wahl, 8 Sprachen, Mitteilungen, Sicherheit & Datenschutz | P1–P6 |
| **Scan (Kamera)** | Scan-FAB › `Kamera` | Dunkler Sucher, orangener Kantenrahmen, Auto-Auslöser, Blitz-Feedback, Seitenzähler, „Fertig“ | E1 |
| **Verarbeitung** | Nach Kamera-Scan oder Datei-Import | Animierter Fuxi, 4 Fortschrittsschritte, Anzeige des aktiven Datenschutz-Modus | E3, P6 |
| **Brief-Karte** | Tipp auf Brief (Start, Archiv, Mitteilung) | Absender, Titel, Ampel, Ordner, Schwere-Hinweis, „Was muss ich tun?“, Frist & Betrag + Prüfen/Ändern, Zahlungs-/GiroCode-Info, Erklärung (3 Modi + Vorlesen), Frag Fuxi (Chips + Freitext), Vorgangs-Zeitleiste, feste Aktionsleiste unten | E4–E10, H1–H6, A2, A3, A6 |
| **Antworten** | Brief-Karte › `Antworten` oder Tab `Schreiben` | Schritt 1: passende Vorlage wählen · Schritt 2: 1–3 Chip-Fragen beantworten → „Brief schreiben lassen“ | W2, W3 |
| **Neuer Brief** | `Schreiben` › `Neuer Brief` oder Vorlage | Freitext oder Sprachdiktat (mit Live-Übersetzung) → automatische Vorlagenerkennung → bis zu 3 Rückfragen | W1, W4, W5 |
| **Editor & Vorschau** | Nach `Antworten` oder `Neuer Brief` | Umschalter `Bearbeiten` / `Vorschau DIN 5008`, Felder An/Betreff/Text, 4 Umschreibe-Stile, Rückübersetzung, Unterschrift | W6, W7 |
| **Gesendet** | Nach Auswahl im Versand-Sheet | Erfolgsbestätigung, Versandprotokoll (Weg, Empfänger, Zeit, Betreff), Sprung „Zum Vorgang“ | W9, W10 |

### Bottom-Sheets (schließen per Tipp außerhalb oder Wisch nach unten)

1. **Hinzufügen (`import`):** Kamera, PDF/Datei, Galerie, E-Mail-Weiterleitung, Netzwerkscanner.
2. **Ordner-Vorschlag (`category`):** Ein-Tipp-Bestätigung nach Scan, alle Ordner-Chips mit Icons + Feld „Eigener Ordner“.
3. **Frist & Betrag ändern (`editFacts`, *neu in v3*):** Anzeige des Original-Textzitats (`quelle`), Korrektur von Fristdatum, Betrag und Betragsart (`Zu zahlen` / `Erstattung` / `Kein Betrag`) sowie Zahlungsweg (`Überweisung` / `Lastschrift`).
4. **Original-Brief (`originalDoc`, *neu in v3*):** Vollansicht des gescannten Briefs/PDFs mit gelb hervorgehobenen Fundstellen für Frist, Betrag und Suchbegriffe + Teilen/Export.
5. **GiroCode (`giro`):** EPC-QR-Code auf weißem Feld, Zahlungsdaten mit Kopier-Knöpfen, Button „Ich habe bezahlt“.
6. **Erinnern (`remind`):** Schalter für 7 Tage vorher, 2 Tage vorher, Fristtag 8:00 Uhr + Kalender-Eintrag (bzw. Schnellchips ohne Frist).
7. **Erledigt (`done`):** Auswahl `Bezahlt`, `Beantwortet`, `Nichts zu tun`, `Nur ablegen`.
8. **Absender (`sender`):** Anschrift, Aktenzeichen/Kundennummer, Historie aller Briefe dieses Absenders.
9. **Mitteilungen (`notifs`):** Tägliche Zusammenfassung und aktive Frist-Erinnerungen (respektiert Sperrbildschirm-Datenschutz).
10. **Versand (`send`):** Drucken (WLAN), Als PDF teilen, Als E-Mail senden, Echter Briefversand (Ausbau).
11. **Unterschrift zeichnen (`signature`, *neu in v3*):** Freihand-Zeichenfläche mit „Löschen“ und „Speichern“.
12. **Werbung erkannt (`spam`, *neu in v3*):** Rückfrage bei Werbepost „Wegwerfen und nicht archivieren?“ oder „Trotzdem behalten“.

**Zurück-Logik:** Die Brief-Karte kehrt immer exakt zu dem Ursprungs-Screen zurück, von dem sie geöffnet wurde (`Start`, `Archiv`, `Schreiben` oder `Mitteilung`). Der `Editor` kehrt verlustfrei zu den beantworteten Fragen zurück.

---

## 5. Onboarding und Erststart (O) · *Neu in v3*

Ein neuer Nutzer darf beim ersten Öffnen weder durch ein Konto-Formular noch durch juristische Textwände blockiert werden.

### O1 Schnellstart in 3 Schritten · MVP

- **Ablauf (unter 30 Sekunden):**
  1. **Willkommen & Sprache:** Kurzes Versprechen (*„Nie wieder eine Frist verpassen – und jeden Brief verstehen“*) + Auswahl von `Meine Sprache` für Erklärungen (Standard: Deutsch; sofort wählbar: Persisch, Arabisch, Türkisch, Englisch usw.).
  2. **Datenschutz & Einwilligung (DSGVO Art. 9):** Verständliche 2-Satz-Erklärung: *„Deine Briefe bleiben verschlüsselt auf deinem Handy. Damit Fuxi Briefe (auch von Krankenkassen oder Ämtern) erklären kann, wird der Text geschwärzt über unseren EU-Server analysiert – ohne Speicherung.“* Mit ausdrücklicher Checkbox/Bestätigung und Link zur Datenschutzerklärung.
  3. **Startklar:** Wahl zwischen *„Ersten Brief scannen“* und *„Mit Musterbrief ausprobieren“* (O2).
- **Regeln:** Kein Benutzerkonto, keine E-Mail-Registrierung, kein Passwortzwang. Kamera- und Push-Berechtigungen werden erst in dem Moment angefragt, in dem der Nutzer zum ersten Mal scannt bzw. eine Erinnerung speichert (*Permission-in-Context*).
- **Abnahme:** Ein Erstnutzer erreicht in maximal 3 Tipps und unter 30 Sekunden seinen ersten gescannten Brief oder den Musterbrief.

### O2 Musterbrief zum Ausprobieren · MVP

- **Ablauf:** Liegt beim ersten Start gerade kein echter Papierbrief bereit, lädt Fuxpost auf Wunsch einen klar als `Muster` gekennzeichneten Bescheid (z. B. Kfz-Steuerbescheid), an dem Erklärung, GiroCode und Antwort-Entwurf gefahrlos ausprobiert und danach mit einem Tipp entfernt werden können.

### O3 Lazy Profiling (Profildaten erst bei Bedarf) · MVP

- **Ablauf:** Name, Anschrift und Unterschrift (P1) werden beim Erststart **nicht** abgefragt. Erst wenn der Nutzer zum ersten Mal auf `Brief schreiben lassen` tippt und das Profil noch leer ist, blendet Fuxpost ein kurzes Sheet *„Dein Absender für den Brief (einmalig)“* ein und speichert die Eingabe für alle künftigen Briefe.

---

## 6. Erfassen und Verstehen (E)

Aus einem Foto oder einer Datei entsteht in höchstens 10 Sekunden eine strukturierte Brief-Karte.

### E1 Scan mit Auto-Auslöser · MVP

- **Ablauf:** Tipp auf den mittleren Scan-Knopf › `Kamera`. Fuxpost erkennt die vier Blattkanten im Kamerabild (Rahmen wechselt auf Fuchs-Orange `#F26B1D`) und löst nach ca. 1 Sekunde Stillhalten automatisch mit kurzem Blitz-Feedback aus. Weitere Seiten desselben Briefs werden direkt nacheinander aufgenommen; Tipp auf `Fertig` startet die Verarbeitung (E3).
- **Regeln:** Automatischer Perspektiv-Zuschnitt (Entzerrung) und Kontrastoptimierung für Lesbarkeit und OCR. Seitenzähler oben rechts (`1 Seite`, `2 Seiten …`). `Fertig` ist erst ab Seite 1 aktiv; manueller Auslöser ist jederzeit nutzbar.
- **Sonderfälle:** Zu dunkel → Hinweis *„Mehr Licht bitte – oder Blitz einschalten“*, Auto-Auslöser pausiert. Verwackelt → *„Kurz stillhalten“*. Fehlende Kamera-Freigabe → erklärende Karte mit Direktknopf zu den Geräteeinstellungen.
- **Abnahme:** Ein zweiseitiger Brief ist mit 3 Tipps (`Scannen` → `Kamera` → `Fertig`) erfasst.

### E2 Import von überall · MVP / 1.0

- **Quellen:** Kamera, PDF/Datei-Auswahl, Foto-Galerie sowie System-Share-Sheet *„Teilen → Fuxpost“* aus Mail, WhatsApp oder Dateimanager (**MVP**); persönliche E-Mail-Weiterleitungsadresse und WLAN-Netzwerkscanner (**1.0**).
- **Regeln:** Umfasst ein importiertes PDF mehr als 4 Seiten oder erkennt die lokale Vorprüfung mehrere getrennte Anschreiben, fragt Fuxpost: *„Ist das ein zusammenhängender Brief oder mehrere einzelne Briefe?“*. Jede importierte Datei bleibt zusätzlich unverändert als Original erhalten (A6).
- **Abnahme:** Ein aus WhatsApp oder Dateien an Fuxpost geteiltes PDF öffnet direkt die Verarbeitung (E3) und landet als Brief-Karte in der App.

### E3 Verarbeitung mit Fortschritt · MVP

- **Ablauf:** Screen *„Fuxi liest deinen Brief …“* mit animiertem Fuxi und 4 sichtbaren Schritten:
  1. *Text auf dem Handy erkennen & sensible Nummern schützen*
  2. *Absender, Frist und Betrag finden*
  3. *In einfachen Sätzen erklären*
  4. *Passenden Ordner vorschlagen*
  Anschließend öffnet sich die fertige Brief-Karte mit dem Ordner-Vorschlag-Sheet (A1) – bzw. bei erkannter Werbung der Werbe-Dialog (E9).
- **Regeln:** Zeigt transparent den Status des Datenschutz-Modus (P6) an. Wechselt der Nutzer währenddessen die App, läuft die Analyse im Hintergrund zu Ende und sendet eine lokale Mitteilung.
- **Sonderfälle:** Kein Internet → Briefbild und lokaler OCR-Text werden sofort gespeichert, Status `Wartet auf Verbindung`; sobald wieder Netz besteht, wird die KI-Erklärung automatisch nachgeladen.

### E4 Brief-Karte · MVP

- **Feste Reihenfolge (immer identisch, damit sich Routine einstellt):**
  1. **Kopf:** Absender-Avatar + tippbarer Absendername (A2) · Brief-Titel · Briefart & Eingangsdatum · Status-Badge oben rechts.
  2. **Einordnung:** Tippbarer Ampel-Chip mit Wort (E5) · Tippbarer Ordner-Chip mit Icon (A1).
  3. **Schwere-Hinweis** (nur wenn `schwer = true`, E10) bzw. **Lastschrift-Warnung** (falls automatische Abbuchung erkannt, H6).
  4. **Kernbox (Hero):** *„Was muss ich tun?“* in genau einem klaren Handlungssatz (in der gewählten Erklärsprache, E6).
  5. **Fakten-Kacheln (2 Spalten):** **Frist** (Wochentag, Datum, Restzeit-Chip) und **Betrag** (Wert, Art wie Nachzahlung/Erstattung, GiroCode-Knopf falls Überweisung nötig).
  6. **Relativer Frist-Rechner** (falls Frist ab Zugang läuft, H1) & **Prüf-Leiste** (`Stimmt` / `Ändern` mit `Nicht geprüft`-Hinweis, H2).
  7. **Erklärungs-Karte:** 3-Stufen-Umschalter (`Original` · `Einfach` · `Meine Sprache`) + Vorlese-Knopf (E8) + Aktenzeichen & Knopf `Original-Brief` (A6).
  8. **Frag Fuxi (E7):** 3 Vorschlagsfragen + freies Eingabefeld + Antwortblase.
  9. **Vorgang (A3):** Chronologische Zeitleiste aller Ereignisse + dezenter KI-/Datenschutz-Nachweis (P6).
- **Feste untere Aktionsleiste:**
  - Bei offenen/laufenden Briefen: `Erinnern` · **`Antworten` (Fuchs-Orange)** · `Erledigt`.
  - Bei erledigten Briefen: Statusanzeige `Erledigt: [Grund]` · `Wieder öffnen` · `Antworten`.
- **Abnahme:** Auf einem Standard-Smartphone (`390 × 844 pt`) sind Absender, Ampel, *„Was muss ich tun?“*, Frist und Betrag ohne Scrollen sichtbar.

### E5 Ampel · MVP

- **Automatische Berechnung:**
  - **Rot (`Dringend`):** Handlung erforderlich (`handlungNoetig = true`) **und** Frist liegt unter 14 Tagen (oder ist bereits abgelaufen) **oder** `schwer = true`.
  - **Gelb (`Bald erledigen`):** Handlung erforderlich, Frist liegt bei ≥ 14 Tagen oder es gibt kein konkretes Fristdatum.
  - **Grün (`Nur Info`):** Keine Handlung erforderlich (`handlungNoetig = false`), reine Information oder Erstattung.
- **Manuelles Übersteuern:** Ein Tipp auf den Ampel-Chip schaltet `Rot → Gelb → Grün` um. Die manuelle Wahl (`ampelManuell`) bleibt für diesen Brief dauerhaft gespeichert.
- **Sortierung:** In „Heute zu tun“ stehen immer alle roten Briefe vor gelben und grünen; innerhalb derselben Ampelfarbe zählt die früheste Frist.

### E6 Erklärung: Original, Einfach, Meine Sprache · MVP / 1.0

- **Ablauf:** Segment-Umschalter mit 3 Stufen:
  - `Original`: Erkannter Volltext des Briefs; aktive Suchtreffer und geprüfte Frist-/Betrags-Quellen werden farbig hervorgehoben (**MVP**).
  - `Einfach`: 3–4 kurze, leicht verständliche Sätze auf Deutsch ohne Behördenjargon (**MVP**).
  - `[Meine Sprache]` (z. B. `Persisch`): Dieselbe einfache Erklärung **sowie** der Kernsatz *„Was muss ich tun?“* in der gewählten Muttersprache (**1.0**).
- **Regeln:** Persisch und Arabisch werden automatisch rechtsbündig (`dir="rtl"`) in `Vazirmatn` gesetzt; Zahlen und Euro-Beträge bleiben eindeutig lesbar.

### E7 Frag Fuxi · 1.0

- **Ablauf:** Unter der Erklärung zeigt Fuxpost **3 passende Vorschlagsfragen** zur jeweiligen Briefart (z. B. *„Was passiert, wenn ich zu spät zahle?“*, *„Kann ich in Raten zahlen?“*) **sowie ein freies Eingabefeld** (*„Eigene Frage zum Brief stellen …“*). Die Antwort erscheint direkt darunter als Sprechblase mit Fuxi-Avatar.
- **Regeln & Rechtsgrenze:** Antworten stützen sich ausschließlich auf den konkreten Brieftext und allgemeines, neutrales Verfahrenswissen. Fragt ein Nutzer nach Rechtsrat oder Erfolgsaussichten (z. B. *„Soll ich Einspruch einlegen?“*, *„Gewinne ich das?“*), antwortet Fuxi verbindlich neutral: *„Ich darf deinen Fall rechtlich nicht bewerten. Ich kann dir aber die Frist zeigen oder eine neutrale Vorlage unter ‚Antworten‘ öffnen – bei wichtigen Fällen hilft eine Beratungsstelle.“*

### E8 Vorlesen · 1.0

- **Ablauf:** Der Lautsprecher-Knopf neben dem Sprach-Umschalter liest den aktuell sichtbaren Modus (`Original`, `Einfach` oder `Meine Sprache`) sowie vorab den Satz *„Was muss ich tun?“* über die System-Sprachausgabe des Smartphones vor. Ein zweiter Tipp stoppt sofort. Fehlt auf dem Gerät ein Sprachpaket für die gewählte Sprache, weist Fuxpost freundlich darauf hin und bietet den Link zu den Spracheinstellungen des Systems an.

### E9 Briefart erkennen & Werbe-Filter · MVP

- **8 Briefarten:** `Rechnung`, `Mahnung`, `Steuerbescheid / Bescheid`, `Anhörung`, `Vertrag / Kündigung`, `Termin`, `Info`, `Werbung`.
- **Werbe-Filter:** Erkennt Fuxpost eindeutig unpersönliche Werbung (`briefart = werbung`), öffnet sich nach der Analyse direkt das Sheet *„Sieht nach Werbung aus – wegwerfen und nicht archivieren?“*. Bei `Wegwerfen` werden Bild und Datensatz restlos gelöscht; bei `Trotzdem behalten` landet der Brief als `Nur Info` (Grün) im gewählten Ordner.
- **Steuerungswirkung:** Die Briefart bestimmt die Ampel-Voreinstellung, die angebotenen Antwort-Vorlagen (W2) und später den Aufbewahrungs-Tipp (A7).

### E10 Schwere-Hinweis · 1.0

- **Auslöser:** Bescheide mit Rechtsbehelfs-/Einspruchsfrist und hohem Risiko, Mahnungen mit Inkasso-/Vollstreckungsandrohung, Gerichtspost (gelber Umschlag), drohendes Fahrverbot, Kündigung von Wohnung oder Arbeitsplatz.
- **Anzeige:** Rote Warnkarte oberhalb von „Was muss ich tun?“ mit Titel **„Wichtig – lass dich beraten“**, kurzer sachlicher Begründung und Knopf **„Beratung in der Nähe“** (listet je nach Thema Verbraucherzentrale, Mieterverein, Schuldnerberatung oder Anwaltssuche der Rechtsanwaltskammer).

---

## 7. Fristen, Bezahlen, Erinnern und Erledigen (H)

### H1 Frist erkennen & berechnen · MVP

- **Feste Fristen:** Konkrete Datumsangaben (*„bis zum 18.11.2026“*, *„fällig am 01.12.2026“*) werden direkt übernommen.
- **Relative Fristen:** Formulierungen wie *„innerhalb von drei Wochen nach Zugang“* oder *„binnen eines Monats nach Bekanntgabe“* aktivieren auf der Brief-Karte das gelbe Zugangs-Modul *„Wann hast du den Brief bekommen?“* mit Schnellknöpfen `Heute`, `Gestern`, `Vorgestern` sowie **`Anderes Datum`** (Kalender-Picker). Jede Änderung berechnet das Fristende sofort neu.
- **Gesetzliche Hinweise (ohne eigenmächtige Datumsänderung):**
  1. **Wochenende / Feiertag:** Fällt das berechnete Fristende auf einen Samstag, Sonntag oder bundesweiten Feiertag, zeigt Fuxpost direkt unter der Frist den Hinweis: *„Hinweis: Fällt auf ein Wochenende/Feiertag – gesetzliche Fristen verschieben sich oft auf den nächsten Werktag, Zahlungsziele teils nicht. Im Zweifel vorher erledigen.“* Das angezeigte Briefdatum selbst wird bewusst nicht stillschweigend verschoben.
  2. **Behörden-Zugangsfiktion:** Bei amtlichen Bescheiden mit Monats-/Wochenfrist ab Bekanntgabe informiert ein kompakter Info-Hinweis über die gesetzliche **4-Tages-Zugangsfiktion** nach Postaufgabe (sofern der Brief nicht später zuging).
- **Mehrere Fristen:** Enthält ein Brief mehrere Termine, wird die **früheste handlungsrelevante Frist** in die Frist-Kachel übernommen; weitere Termine stehen in der Erklärung.

### H2 Frist und Betrag bestätigen oder korrigieren · MVP

- **Anzeige vor Bestätigung:** Solange der Nutzer Frist und Betrag noch nicht bestätigt hat, erscheint an der Frist-/Betrags-Kachel das Dezentschild `Nicht geprüft` (bzw. orange hervorgehoben `Bitte prüfen`, falls die KI-Sicherheit unter `0,80` liegt). Darunter steht die Prüfleiste: *„Fuxi hat Frist und Betrag erkannt. Bitte kurz mit dem Brief vergleichen.“* mit zwei gleichwertig erreichbaren Knöpfen: **`Stimmt`** und **`Ändern`**.
- **Ändern-Sheet (*neu in v3*):** Tipp auf `Ändern` öffnet ein übersichtliches Sheet mit:
  1. Dem **Original-Textzitat (`quelle`)** aus dem Brief zur sofortigen Sichtkontrolle,
  2. Datumsfeld für die Frist (inkl. Option *„Keine Frist“*),
  3. Betragsfeld + Auswahl der Betragsart (`Zu zahlen`, `Erstattung / Guthaben`, `Kein Betrag`) und des Zahlungswegs (`Überweisung`, `Wird per Lastschrift abgebucht`).
- **Regeln:** Erinnerungen laufen sicherheitshalber schon vor der Bestätigung an, damit kein vergessener Brief durchrutscht. Jede manuelle Korrektur setzt `geprueft = true` und wird anonymisiert als Qualitätsmetrik für die Erkennungsgenauigkeit gezählt (nur lokal im Testprotokoll bzw. mit Opt-in).

### H3 Heute zu tun · MVP

- **Hero-Karte oben:** Zeigt die Zahl der offenen Briefe mit Fuxi-Illustration, die nächste anstehende Frist mit Restzeit und den Primärknopf **`Jetzt erledigen`** (öffnet direkt den dringendsten offenen Brief).
- **Aufgabenliste darunter:** Zeigt alle nicht erledigten Briefe, sortiert nach Ampel (`Rot → Gelb → Grün`) und Fristdatum. Jede Zeile enthält Absender-Kachel mit Ampel-Punkt, Titel, Absendername, farbigen Frist-/Ampel-Chip, optionales Badge `In Arbeit` sowie rechts den **Schnell-Erledigt-Haken** (öffnet H5).
- **Leerer Zustand:** Sind alle Briefe erledigt, erscheint die grüne Erfolgskarte *„Alles erledigt. Fuxi hält Wache.“*

### H4 Erinnerungen · MVP

- **Standard-Zeitpunkte:** `7 Tage vorher`, `2 Tage vorher` und `am Morgen des Fristtags` jeweils um `08:00 Uhr` (global anpassbar unter `Profil › Mitteilungen`, P4).
- **Individuell pro Brief:** Tipp auf `Erinnern` öffnet das Erinnerungs-Sheet mit Schaltern für jeden Zeitpunkt (inkl. berechnetem Wochentag und Datum) sowie dem Schalter **`Im Handy-Kalender eintragen`**. Bereits vergangene Zeitpunkte werden automatisch ausgegraut/übersprungen.
- **Briefe ohne Frist:** Bietet stattdessen drei Schnell-Erinnerungen an: `Morgen früh`, `In 3 Tagen`, `In 1 Woche`.
- **Nachvollziehbarkeit:** Jede gespeicherte Erinnerung wird mit Datum in die Vorgangs-Zeitleiste (A3) eingetragen.

### H5 Status und Erledigt · MVP

- **Status-Lebenszyklus:** `Offen` → `In Arbeit` (automatisch, sobald eine Antwort gedruckt/gesendet wurde) → `Erledigt`.
- **Erledigt-Sheet:** Fragt mit 4 klaren Icon-Optionen *„Wie hast du es erledigt?“*:
  - `Bezahlt` (Überweisung / GiroCode erledigt)
  - `Beantwortet` (Antwort ist verschickt)
  - `Nichts zu tun` (reine Info oder automatische Abbuchung/Erstattung zur Kenntnis genommen)
  - `Nur ablegen` (wandert ohne Aktion ins Archiv)
- **Wirkung:** Alle offenen Frist-Erinnerungen dieses Briefs werden gelöscht; der Erledigt-Grund steht mit Datum im Vorgang. Über `Wieder öffnen` lässt sich der Brief jederzeit auf `Offen` zurücksetzen.

### H6 GiroCode & Schutz vor Doppelzahlung · MVP (Schutz) / 1.0 (GiroCode)

- **Zahlungsweg- & Erstattungs-Prüfung (*neu in v3, MVP*):**
  - **SEPA-Lastschrift erkannt (`zahlungsweg = lastschrift`):** Steht im Brief z. B. *„Der Betrag wird per SEPA-Lastschrift von Ihrem Konto eingezogen“*, zeigt Fuxpost **keinen** GiroCode an, sondern ein deutliches Schutz-Banner: *„Automatische Abbuchung (Lastschrift) – bitte nicht selbst überweisen, sonst zahlst du doppelt.“*
  - **Erstattung erkannt (`betragArt = erstattung`):** Bei Steuerrückzahlungen oder Gutschriften wird der Betrag grün mit Zusatz `Erstattung` dargestellt – kein GiroCode, kein Zahlungsaufruf.
- **GiroCode erzeugen (*1.0*):** Nur wenn tatsächlich eine Überweisung durch den Nutzer nötig ist (`betragArt = zu_zahlen` und `zahlungsweg = ueberweisung`) und eine valide IBAN erkannt wurde, erzeugt Fuxpost lokal einen standardisierten **EPC-QR-Code (GiroCode)**.
  - Darunter stehen Empfänger, IBAN, Betrag und Verwendungszweck jeweils mit **Ein-Tipp-Kopieren-Knopf** (falls die Banking-App auf demselben Handy geöffnet wird!).
  - Fuxpost führt niemals selbst Zahlungen aus. Nach dem Scannen/Kopieren markiert ein Tipp auf **`Ich habe bezahlt`** den Brief direkt als `Erledigt: Bezahlt`.
  - Fehlt die IBAN im Brief, erscheint der Hinweis *„Keine IBAN im Brief gefunden“*.

### H7 Mitteilungen · MVP

- **Mitteilungszentrale:** Tipp auf das Glocken-Icon oben rechts auf der Startseite öffnet das Sheet `Mitteilungen` mit der täglichen Zusammenfassung (*„3 Briefe offen, 2 mit Frist“*) und allen anstehenden Frist-Warnungen. Ein Tipp springt direkt in den jeweiligen Brief.
- **Sperrbildschirm-Datenschutz:** Ist unter `Profil › Sicherheit` die Option *„Beträge auf Sperrbildschirm ausblenden“* aktiv (P6), lauten Push-Mitteilungen neutral *„Frist in 3 Tagen: Kfz-Steuer 2027“* (ohne Euro-Betrag).

---

## 8. Antworten und Schreiben (W)

Fuxpost erstellt formgerechte deutsche Schreiben aus einer geprüften Vorlagenstruktur und 1–3 kurzen Angaben des Nutzers.

### W1 Neuer Brief (freier Brief) · MVP

- **Ablauf:** `Schreiben › Neuer Brief` (oder Schnellaktion auf Start). Der Nutzer beschreibt sein Anliegen in 1–2 Sätzen per Tastatur, Sprachdiktat (W4) oder Tipp auf einen Beispiel-Chip. `Weiter` ordnet das Anliegen automatisch einer passenden Vorlage (W5) zu oder nutzt den universellen freien Brief.
- **Rückfragen:** Fuxpost stellt maximal 3 gezielte Rückfragen mit sinnvollen Vorschlagswerten (z. B. *Firma*, *Kundennummer*, *Kündigen zum*). Danach erzeugt `Brief schreiben lassen` den editierbaren Entwurf (W6).
- **Abnahme:** Die Eingabe *„Handyvertrag kündigen“* erkennt ohne Umweg die Kündigungsvorlage.

### W2 Antwort-Vorlage wählen · MVP

- **Ablauf:** Tipp auf `Antworten` in einer Brief-Karte zeigt 1–3 zur Briefart passende Antwortwege:

| Briefart | Angebotene Antwort-Vorlagen |
| :--- | :--- |
| **Rechnung, Steuerbescheid** | Ratenzahlung anfragen · Stundung beantragen · Rückfrage stellen · *(optional selbst wählbar: Einspruch / Widerspruch)* |
| **Strom- / Nebenkostenabrechnung** | Ratenzahlung anfragen · Abschlag anpassen · Belege / Rückfrage anfordern |
| **Mahnung / Zahlungserinnerung** | Zahlung bereits erfolgt mitteilen · Ratenzahlung anfragen · Rückfrage stellen |
| **Anhörung (z. B. Bußgeld)** | Anhörungsbogen zurücksenden · Messfoto / Unterlagen anfordern |
| **Info, Sonstiges** | Rückfrage stellen |

- **Neutralitätshinweis:** Unter jeder Vorlagenliste steht fest: *„Vorlagen zum Auswählen – Fuxpost bewertet deinen Fall nicht.“* Rechtsbehelfe wie Widerspruch/Einspruch werden nie aktiv empfohlen, stehen aber als neutrale Formulierhilfe bereit, wenn der Nutzer sie selbst wählt.

### W3 Kurze Fragen zur Antwort · MVP

- **Ablauf:** Pro gewählter Vorlage stellt Fuxpost 1–2 kurze Fragen mit großen Antwort-Chips (z. B. *„In wie vielen Raten?“* → `2 Raten` · `3 Raten` · `4 Raten` und *„Ab wann?“*). Der Primärknopf `Brief schreiben lassen` wird aktiv, sobald alle Fragen beantwortet sind.

### W4 Diktieren in der eigenen Sprache · 1.0

- **Ablauf:** Mikrofon-Knopf *„Auf [Meine Sprache] diktieren“* im Screen `Neuer Brief`. Nach dem Sprechen zeigt Fuxpost transparent untereinander: *(1)* den erkannten Satz in der Originalsprache (z. B. Persisch in RTL) und *(2)* die deutsche Übersetzung, die automatisch ins Beschreibungsfeld übernommen wird.

### W5 Alle 6 Standard-Vorlagen · 1.0

Im Tab `Schreiben` stehen 6 direkt startbare Vorlagen-Kacheln mit Icons bereit:
1. **Kündigung** (Vertrag fristgerecht beenden + schriftliche Bestätigung anfordern)
2. **Mangel melden** (z. B. Heizung defekt, Schimmel an Hausverwaltung/Vermieter)
3. **Adressänderung** (neue Anschrift ab Stichtag mitteilen)
4. **Vollmacht** (z. B. Abholung von Dokumenten/Führerschein)
5. **Widerspruch / Einspruch** *(neu in der Demo ergänzt)* (fristwahrender Widerspruch gegen Bescheid/Abrechnung mit Aktenzeichen)
6. **Ratenzahlung** *(neu in der Demo ergänzt)* (Teilzahlung für offene Forderung vorschlagen)

Alle Vorlagen übernehmen automatisch die Profildaten (P1).

### W6 Brief-Editor · MVP

- **Ablauf:** Zeigt oben deutlich das Badge `KI-Entwurf · bitte prüfen`. Darunter liegen drei frei bearbeitbare Felder: **`An`** (Empfängeranschrift, bei Antworten direkt aus dem Brief übernommen), **`Betreff`** (inkl. Aktenzeichen/Kundennummer) und **`Text`** (inkl. Anrede und Grußformel).
- **Rückübersetzung (1.0):** Ist als Sprache eine Fremdsprache gewählt (oder wurde diktiert), zeigt eine Kontrollkarte unter dem Editor eine **Rückübersetzung des deutschen Briefentwurfs in die eigene Sprache**, damit der Nutzer genau weiß, was er unterschreibt.

### W7 Umschreiben und Vorschau DIN 5008 · MVP

- **Stil-Umschalter:** Vier Knöpfe `Standard` · `Kürzer` · `Höflicher` · `Einfacher` formulieren den Brieftext sofort passend um (ab 1.0 auch gezielt für markierte Absätze).
- **Reiter „Vorschau DIN 5008“:** Zeigt das fertige Schreiben maßstabsgetreu auf weißem Papier:
  - Unterstrichene einzeilige Rücksendezeile in kleiner Schrift,
  - Positioniertes Anschriftfeld für **DIN-lang-Fensterumschläge**,
  - Rechter Infoblock mit Absenderkontakt, Ort + aktuellem Datum und *„Ihr Zeichen: …“*,
  - Hervorgehobene Betreffzeile, Brieftext, Grußformel und die **gezeichnete persönliche Unterschrift** (P1).

### W8 Antworten direkt aus dem Tab Schreiben · MVP

- Der Tab `Schreiben` listet unter „Auf einen Brief antworten“ alle offenen Briefe samt verfügbaren Antwortoptionen; ein Tipp springt ohne Umweg direkt in die Vorlagenwahl (W2).

### W9 Drucken und Senden · MVP / später

- **Ablauf:** Tipp auf `Fertig – drucken oder senden` öffnet das Versand-Sheet mit klaren Icons:
  - **Drucken** (übergibt das DIN-5008-PDF an das System-Druckmenü / AirPrint / WLAN-Drucker) · *MVP*
  - **Als PDF teilen** (für Dateien, Messenger, Ablage) · *MVP*
  - **Als E-Mail senden** (öffnet die Mail-App mit vorausgefülltem Empfänger, Betreff und PDF-Anhang) · *MVP*
  - **Als echten Brief per Post verschicken** (über einen deutschen Hybridpost-Partner inkl. Druck, Kuvertierung & Porto; Preis wird vor Bestätigung transparent angezeigt; optional Einschreiben) · *Später*
- **Sicherheitsregel:** Kein Versand ohne diesen expliziten letzten Tipp des Nutzers.

### W10 Versandprotokoll · MVP

- Nach Abschluss zeigt der Screen `Gesendet` das vollständige Protokoll (`Weg`, `An`, `Datum & Uhrzeit`, `Betreff`).
- Bei Antworten wird das Schreiben automatisch an die Vorgangs-Zeitleiste (A3) gehängt und der Briefstatus wechselt von `Offen` auf `In Arbeit`. Alle Ausgangsschreiben sind jederzeit im Archiv unter dem Ordner-Chip `Gesendet` abrufbar. Ab 1.0 kann optional ein Foto des Einlieferungs-/Einschreibebelegs angehängt werden.

---

## 9. Archiv, Vorgänge und Suche (A)

### A1 Ordner mit Lerneffekt · MVP

- **8 feste Standard-Ordner (jeweils mit eigenem Icon):** `Behörden` · `Steuern` · `Versicherung` · `Bank` · `Arbeit` · `Wohnung` · `Gesundheit` · `Auto`. Dazu der automatische Ausgangsordner `Gesendet` sowie beliebig viele **eigene Ordner** (z. B. `Kinder`, `Eltern`).
- **Ein-Tipp-Bestätigung nach Scan:** Nach E3 fragt das Sheet *„Vorschlag: [Ordner] – stimmt das?“* mit großem Knopf `Ja, passt`, allen Ordner-Chips darunter und dem Eingabefeld `Eigener Ordner`.
- **Absender-Lernen:** Wählt der Nutzer für einen Absender einen anderen Ordner, speichert Fuxpost diesen als `standardOrdner` beim Absender (A2) – künftige Briefe desselben Absenders landen automatisch dort.

### A2 Absender-Seite · MVP

- Tipp auf den unterstrichenen Absendernamen in der Brief-Karte öffnet das Absender-Sheet mit vollständiger Anschrift, gespeichertem Aktenzeichen/Kundennummer, Standard-Ordner und der chronologischen Liste **aller bisherigen Briefe dieses Absenders** samt Status.

### A3 Vorgang mit Zeitleiste · MVP

- Unten auf jeder Brief-Karte dokumentiert eine vertikale Zeitleiste lückenlos jeden Schritt mit Datum (z. B. *12.11. Brief erhalten und gescannt → 15.11. Frist & Betrag bestätigt → 15.11. Erinnerungen gesetzt → 15.11. Antwort gedruckt → 16.11. Erledigt: Bezahlt*).
- Folgepost desselben Absenders mit identischem Aktenzeichen/Kundennummer wird automatisch demselben Vorgang zugeordnet.

### A4 Stichwort- und Alltagssprache-Suche · MVP / 1.0

- **Volltext-Stichwortsuche (MVP):** Durchsucht in Echtzeit (< 0,5 s) Titel, Absender, Ordner, Aktenzeichen, einfache Erklärung **und den gesamten OCR-Originaltext**. Treffer im Originaltext zeigen direkt in der Ergebnisliste den passenden Textausschnitt (*„Im Original: …Fahrverbot von einem Monat…“*) und markieren das Suchwort beim Öffnen der Brief-Karte im Reiter `Original` gelb.
- **Fragen in Alltagssprache (1.0):** Erkennt die Suche eine Frage (z. B. *„Wie hoch war meine Kfz-Steuer?“*, *„Wann ist Strom fällig?“* oder *„Wie viel Steuererstattung bekomme ich?“*), blendet Fuxi über der Trefferliste eine **Direktantwort-Karte** mit dem exakten Betrag/Datum und Direktlink zum Quell-Brief ein.

### A5 Kombinierbare Filter · MVP / 1.0

- Direkt unter den Ordner-Chips liegen kombinierbare Schnellfilter: `Nur offene` · `Mit Frist` · `Mit Betrag` · `Dringend (Rot)` (ab 1.0 zusätzlich Jahresfilter). Über der Liste steht immer die genaue Trefferanzahl.

### A6 Original-Ansicht mit Fundstellen & Export · MVP / 1.0

- **Original-Ansicht (*neu in v3 präzisiert*):** Jede gescannte Seite und jedes importierte PDF bleibt unverändert lokal gespeichert. Tipp auf `Original-Brief / PDF` in der Brief-Karte öffnet das Original-Dokumenten-Sheet mit Seitenansicht, gelb hervorgehobenen Belegstellen für Frist und Betrag (`quelle`) und dem Knopf `Als durchsuchbares PDF teilen`.
- **Sammel-Export (1.0):** Komplette Ordner oder Jahrgänge lassen sich als verschlüsseltes oder offenes ZIP-Archiv exportieren (z. B. für Umzug oder Steuererklärung).

### A7 Aufbewahrungs-Tipp · später

- Unverbindlicher Orientierungshinweis je Briefart zur üblichen Aufbewahrungsdauer (z. B. Handwerkerrechnungen 2 Jahre, Steuerunterlagen länger) – niemals automatisches Löschen.

---

## 10. Profil, Sprache, Mitteilungen, Sicherheit und Familie (P)

### P1 Mein Profil mit gezeichneter Unterschrift · MVP

- **Felder:** `Name`, `Straße und Hausnummer`, `PLZ und Ort`, `E-Mail`, `Telefon`.
- **Unterschrift zeichnen (*in v3 interaktiv*):** Der Nutzer zeichnet seine Unterschrift einmal mit dem Finger auf dem Touch-Feld (wird lokal als glatter Vektorpfad/SVG gespeichert, jederzeit lösch- und erneuerbar).
- **Verwendung:** Fließt automatisch in jeden neuen Briefentwurf und die DIN-5008-Vorschau ein. Nachträgliche Änderungen wirken nur auf neue Entwürfe, nicht auf bereits protokollierte Ausgangsbriefe.

### P2 Design · MVP

- Visuelle Vorschaukarten für `Hell` und `Dunkel` (in der echten App ergänzt um `System-Standard`), synchron mit dem Sonnen-/Mond-Schnellschalter auf der Startseite.

### P3 Meine Sprache · 1.0

- **8 unterstützte Sprachen:** `Persisch (فارسی)`, `Arabisch (العربية)`, `Türkisch (Türkçe)`, `Ukrainisch (Українська)`, `Russisch (Русский)`, `Polnisch (Polski)`, `Englisch (English)`, `Französisch (Français)` – sowie `Deutsch`.
- Steuert die Übersetzung von *„Was muss ich tun?“*, der Brief-Erklärung (E6), der Vorlesestimme (E8), des Sprachdiktats (W4) und der Rückübersetzung im Editor (W6).

### P4 Mitteilungen · MVP (Push) / 1.0 (E-Mail)

- Schalter für `Push-Mitteilungen`, `E-Mail-Erinnerungen` (1.0), Standard-Vorlaufzeiten (`7 Tage vorher`, `2 Tage vorher`, `Am Fristtag`), `Tägliche Zusammenfassung` (Standard `08:00 Uhr`) sowie automatische Nachtruhe (`22:00 – 07:00 Uhr`).

### P5 Monatsrückblick · später

- Kompakte Monatskarte auf der Startseite: Anzahl erhaltener Briefe, davon erledigt sowie Summe der **zu zahlenden Rechnungen** im aktuellen Monat (Erstattungen werden getrennt ausgewiesen und nicht fälschlich addiert).

### P6 Sicherheit und Datenschutz · MVP / 1.0

| Einstellung / Funktion | Wirkung | Standard | Version |
| :--- | :--- | :---: | :---: |
| **App-Sperre** | Entsperren per Face ID, Fingerabdruck oder Geräte-PIN beim App-Start und nach 5 Minuten im Hintergrund | **An** | **MVP** |
| **Datenschutz-Modus (Lokale Schwärzung)** | On-Device-OCR erkennt Text lokal und ersetzt IBAN, Steuer-ID, Sozialversicherungsnummer und Geburtsdatum vor dem KI-Aufruf durch Platzhalter (`[IBAN_1]`). Original-IBAN verbleibt ausschließlich lokal für den GiroCode. | **An** | **MVP** *(aus 1.0 vorgezogen)* |
| **Beträge auf Sperrbildschirm ausblenden** | Push-Mitteilungen nennen Brief-Titel und Frist, aber keinen Euro-Betrag | **Aus** | **MVP** |
| **Cloud-Sicherung** | Ende-zu-Ende-verschlüsseltes tägliches Backup im eigenen iCloud Drive / Google Drive für Gerätewechsel | **Aus** | **1.0** |

- **Kein heimlicher Bild-Upload:** Ist die lokale Texterkennung bei einem stark verschatteten Foto zu unsicher (< 55 % OCR-Konfidenz) und der Datenschutz-Modus aktiv, schickt Fuxpost **niemals ungefragt das ungeschwärzte Foto** an den Server, sondern bittet zuerst um ein schärferes Foto bei mehr Licht (oder fragt explizit um einmalige Freigabe).
- **Transparenz & Löschrecht:** Jede Brief-Karte zeigt unten im Vorgang, wann der Text KI-analysiert wurde und ob der Datenschutz-Modus aktiv war. Unter `Profil › Sicherheit` entfernt **`Alle Daten löschen`** nach zweistufiger Bestätigung sämtliche Briefe, PDFs, Profildaten, Schlüssel und optionale Cloud-Backups unwiderruflich.

### P7 Familien-Modus · später

- Bis zu 5 getrennte Post-Archive; Angehörige (Persona Sara) können nach Einladung per lokalem QR-Schlüsseltausch Briefe einsehen, kommentieren und Antworten vorbereiten – die Freigabe zum Versenden bleibt beim Post-Inhaber (oder explizit Bevollmächtigten).

---

## 11. Datenmodell und KI-Verarbeitung

Alle Daten liegen lokal in einer mit **SQLCipher (AES-256)** verschlüsselten SQLite-Datenbank; der Datenbank-Schlüssel liegt ausschließlich in der Hardware-Keychain (`iOS Keychain` / `Android Keystore`).

### Objekt `Brief` (`letters`) – Erweitertes v3-Schema

| Feld | Typ | Beispiel | Beschreibung / Neuerung in v3 |
| :--- | :--- | :--- | :--- |
| `id` | `TEXT (UUID)` | `3f2a…` | Primärschlüssel |
| `absenderId` | `TEXT (FK)` | `abs_hza_dus` | Verweis auf Tabelle `absender` (A2) |
| `titel` | `TEXT` | `Kfz-Steuer 2027` | Kurzer, verständlicher Titel (editierbar) |
| `briefart` | `ENUM` | `bescheid` | `rechnung`, `mahnung`, `bescheid`, `anhoerung`, `vertrag`, `termin`, `info`, `werbung` (E9) |
| `ordner` | `TEXT` | `Auto` | Einer der 8 Standardordner oder eigener Ordnername (A1) |
| `eingang` | `DATE (ISO)` | `2026-11-12` | Scan-Datum oder vom Nutzer gewähltes Zugangsdatum (H1) |
| `frist` | `DATE \| NULL` | `2026-11-18` | Berechnetes oder festes Fristdatum (H1) |
| `fristRelativTage` | `INT \| NULL` | `21` | Tage ab `eingang`, falls relative Frist im Brief steht |
| `quelleFrist` | `TEXT \| NULL` | `bis zum 18.11.2026 zu entrichten` | **Neu in v3:** Wörtliches Zitat aus `originalText` zum Prüfen & Hervorheben (H2, A6) |
| `betragWert` | `DECIMAL \| NULL` | `187.00` | Numerischer Betrag (in EUR / Währung) |
| `betragWaehrung` | `TEXT` | `EUR` | ISO-Währungscode |
| `betragArt` | `ENUM` | `zu_zahlen` | **Neu in v3:** `zu_zahlen` \| `erstattung` \| `abschlag_info` \| `drohend` \| `kein_betrag` (H6, P5) |
| `zahlungsweg` | `ENUM` | `ueberweisung` | **Neu in v3:** `ueberweisung` \| `lastschrift` \| `bereits_bezahlt` \| `kein_zahlungsfall` (H6) |
| `quelleBetrag` | `TEXT \| NULL` | `auf 187,00 EUR festgesetzt` | **Neu in v3:** Wörtliches Zitat des Betrags im Originaltext (H2, A6) |
| `iban` | `TEXT \| NULL` | `DE00…` | Lokal extrahierte Empfänger-IBAN (geht im Datenschutz-Modus **nicht** an die KI) |
| `verwendungszweck` | `TEXT \| NULL` | `Kfz-Steuer KFZ 4711-26` | Zahlungsreferenz für EPC-GiroCode (H6) |
| `zeichen` | `TEXT \| NULL` | `KFZ 4711-26` | Aktenzeichen, Versicherungs- oder Kundennummer |
| `handlungNoetig` | `BOOLEAN` | `true` | Steuert mit `frist` die automatische Ampel (E5) |
| `ampel` / `ampelManuell` | `ENUM` | `rot` / `NULL` | Automatische Ampel (`rot`, `gelb`, `gruen`) und optionale Nutzer-Übersteuerung |
| `status` / `erledigtAls` | `ENUM` | `offen` / `NULL` | `offen` \| `arbeit` \| `erledigt`; Grund: `Bezahlt`, `Beantwortet`, `Nichts zu tun`, `Nur abgelegt` |
| `geprueft` | `BOOLEAN` | `false` | `true`, sobald der Nutzer Frist & Betrag mit `Stimmt` oder `Ändern` bestätigt hat (H2) |
| `sicherheitFrist` / `Betrag`| `REAL` | `0.95` / `0.98` | KI-Konfidenz (`0.0–1.0`); unter `0.80` orange Warnung `Bitte prüfen` |
| `schwer` / `schwerGrund` | `BOOLEAN / TEXT`| `false` / `NULL` | Löst roten Beratungs-Hinweis aus (E10) |
| `originalText` | `TEXT` | `Bescheid über …` | Vollständiger On-Device-OCR-Text für lokale Volltextsuche (A4) |
| `todo` | `JSON (i18n)` | `{"de": "187 € …", "fa": "…"}` | 1-Satz-Handlungsanweisung je Sprache (E4, E6) |
| `erklaerung` | `JSON (i18n)` | `{"de": "…", "fa": "…"}` | Einfache Erklärung in 3–4 kurzen Sätzen je Sprache (E6) |
| `fragen` | `JSON Array` | `[{"q":"…","a":"…"}]` | Vorschlagsfragen + gestellte eigene Fragen & Antworten (E7) |
| `anKiGesendetAm` | `DATETIME \| NULL`| `2026-11-12T09:14:00Z` | Zeitstempel + Flag `datenschutzAktiv` für volle Transparenz (P6) |

### Weitere Tabellen

1. **`seiten` (`pages`):** `id`, `briefId`, `nummer`, `bildPfad`, `pdfPfad`, `ocrKonfidenz` (1 Brief → 1..n Seiten).
2. **`absender` (`senders`):** `id`, `name`, `kurz`, `anschrift`, `zeichen`, `standardOrdner` (lernt aus A1-Korrekturen).
3. **`ereignisse` (`events`):** `id`, `briefId`, `datum`, `art` (`erhalten`, `geprueft`, `erinnerung`, `antwort`, `erledigt`), `text` (Zeitleiste A3).
4. **`erinnerungen` (`reminders`):** `id`, `briefId`, `zeitpunkt`, `kanal` (`push`, `mail`, `kalender`), `notificationId`, `ausgeloest` (H4).
5. **`entwuerfe` (`drafts`):** `id`, `briefId` (optional), `vorlage`, `antwortenJson`, `an`, `betreff`, `text`, `stilModus`, `rueckUebersetzung`, `gesendetAm`, `versandweg` (W6–W10).
6. **`einstellungen` (`settings`, Singleton):** `profilJson`, `unterschriftSvg`, `sprache`, `theme`, `mitteilungenJson`, `sicherheitJson`, `eigeneOrdnerJson`, `onboardingFertig` (O1, P1–P6).

### KI-Verarbeitungs-Ablauf und JSON-Ausgabeformat (v3)

1. **On-Device-OCR & Lokale Schwärzung:** Das Smartphone erkennt den Text lokal auf dem Gerät. Eine deterministische Vorstufe extrahiert IBAN, BIC, Steuer-ID, Geburtsdatum und Telefonnummern lokal und ersetzt sie bei aktivem Datenschutz-Modus im Analysetext durch Token (`[IBAN_1]`, `[STEUER_ID]`, `[GEBURTSDATUM]`).
2. **Zustandsloser EU-Server-Proxy:** Der geschwärzte Text geht per TLS 1.3 an den Fuxpost-API-Proxy in der EU. Der Proxy hält den LLM-Schlüssel, erzwingt `store: false` / Zero-Data-Retention beim KI-Anbieter und speichert keinerlei Briefinhalte.
3. **Strukturiertes KI-Ausgabeformat (JSON Schema Strict Mode):**

```json
{
  "istBrief": true,
  "absender": {
    "name": "Hauptzollamt Düsseldorf",
    "anschrift": "Hauptzollamt Düsseldorf\nKraftfahrzeugsteuer\nPostfach 10 12 51\n40003 Düsseldorf"
  },
  "titel": "Kfz-Steuer 2027",
  "briefart": "bescheid",
  "ordnerVorschlag": "Auto",
  "handlungNoetig": true,
  "frist": {
    "datum": "2026-11-18",
    "relativTage": null,
    "quelle": "bis zum 18.11.2026 zu entrichten"
  },
  "betrag": {
    "wert": 187.00,
    "waehrung": "EUR",
    "art": "zu_zahlen",
    "zahlungsweg": "ueberweisung",
    "verwendungszweck": "Kfz-Steuer KFZ 4711-26",
    "quelle": "auf 187,00 EUR festgesetzt"
  },
  "zeichen": "KFZ 4711-26",
  "todo": {
    "de": "187 € Kfz-Steuer bis 18.11. überweisen.",
    "zielsprache": "تا ۱۸ نوامبر مبلغ ۱۸۷ یورو مالیات خودرو واریز کنید."
  },
  "erklaerung": {
    "de": "Das Hauptzollamt hat die Kfz-Steuer für dein Auto für 2027 berechnet. Du musst 187 € bis zum 18. November überweisen. Bei verspäteter Zahlung kommen Säumniszuschläge hinzu.",
    "zielsprache": "اداره گمرک مالیات خودروی شما را برای سال ۲۰۲۷ محاسبه کرده است..."
  },
  "schwer": false,
  "schwerGrund": null,
  "antwortVorlagen": ["raten", "stundung", "frage"],
  "vorschlagsFragen": [
    { "q": "Was passiert, wenn ich zu spät zahle?", "a": "Für jeden angefangenen Monat entsteht ein Säumniszuschlag nach § 240 AO." },
    { "q": "Kann ich in Raten zahlen?", "a": "Du kannst beim Hauptzollamt eine Ratenzahlung oder Stundung anfragen. Nutze unten ‚Antworten‘." },
    { "q": "Wird der Betrag automatisch abgebucht?", "a": "Nein, laut Brief sollst du den Betrag bis 18.11.2026 selbst überweisen." }
  ],
  "sicherheit": { "frist": 0.96, "betrag": 0.99 }
}
```

4. **Lokale Nachbereitung:** Die App validiert das JSON-Schema, verknüpft die lokal zurückgehaltene Original-IBAN für den GiroCode, prüft auf bekannte Absender-Ordner (A1), berechnet relative Fristen und Ampel (E5) deterministisch im App-Code (nie durch die KI raten lassen!) und setzt `geprueft = false`.

### Verbindliche Fehlerfälle

| Fehlerfall | Verhalten der App |
| :--- | :--- |
| **Foto kaum lesbar** (OCR-Konfidenz < 55 %) | *„Ich kann den Brief schlecht lesen – bitte noch einmal bei mehr Licht fotografieren.“* Originalbild kann trotzdem behalten oder neu aufgenommen werden. |
| **Kein Brief erkannt** (`istBrief = false`, z. B. Tisch) | *„Das sieht nicht wie ein Brief oder Dokument aus.“* Nichts wird im Archiv gespeichert. |
| **Frist oder Betrag unsicher** (`sicherheit < 0.80`) | Kachel erhält orangen Warnrahmen und das Badge **`Bitte prüfen`**; H2-Prüfleiste fordert aktiv zum Abgleich mit dem markierten Zitat auf. |
| **Kein Internet / KI-Dienst nicht erreichbar** | Automatischer Retry nach 30 s; danach Speicherung mit Status `Wartet auf Verbindung` – lokaler OCR-Text ist bereits durchsuchbar, KI-Erklärung folgt automatisch im Hintergrund. |
| **Brief ist nicht auf Deutsch** | Fuxpost analysiert ihn dennoch und liefert die Erklärung sowohl auf Deutsch als auch in `Meine Sprache`. |

---

## 12. Technische Zielarchitektur (Von der Demo zum Produkt) · *Neu in v3*

Da aus der klickbaren Demo im nächsten Schritt das echte Produkt entsteht, ist das Design- und Datenmodell der Demo bereits 1:1 auf die Zielarchitektur zugeschnitten:

### Empfohlener Technologie-Stack

- **App-Framework (iOS & Android aus einer Codebasis):** **React Native mit Expo (Managed / Prebuild Workflow)** und **TypeScript** (Android ≥ 10, iOS ≥ 16).
- **Design-Tokens & UI:** Exakte Übernahme der semantischen Theme-Variablen (`--bg`, `--card`, `--hero`, `--accent`, Ampel-Tokens) und aller `24×24`-SVG-Icons sowie Fuxi-Vektorgrafiken aus der Demo (`react-native-svg`).
- **Dokumentenscan & On-Device-OCR:**
  - Kamera mit Kantenerkennung & Perspektivkorrektur: `react-native-document-scanner-plugin` (nutzt nativ Apple VisionKit auf iOS und Google ML Kit Document Scanner auf Android – komplett lokal & kostenlos!).
  - Lokale Texterkennung: Apple `VNRecognizeTextRequest` / Google ML Kit Text Recognition v2 auf dem Gerät.
- **Lokale Datenhaltung & Sicherheit:**
  - Datenbank: `expo-sqlite` mit **SQLCipher**-Verschlüsselung.
  - Schlüssel & Sperre: `expo-secure-store` + `expo-local-authentication` (Face ID / Touch ID / Biometrie).
- **Erinnerungen & Hintergrund:** `expo-notifications` (rein lokale Trigger, funktionieren im Flugmodus und nach Geräteneustart).
- **DIN-5008-Briefdruck & PDF-Erzeugung:** `expo-print` + `expo-sharing` – das HTML/CSS-Template der DIN-5008-Vorschau (inkl. eingebetteter SVG-Unterschrift aus einem Touch-Canvas) aus der klickbaren Demo kann **direkt 1:1** zur nativen PDF-Generierung und AirPrint/WLAN-Druckausgabe weiterverwendet werden!
- **EU-Backend-Proxy (minimal & zustandslos):** Schlanker TypeScript-Service (z. B. Fastify auf Hetzner Cloud Deutschland / Frankfurt, ohne Datenbank für Briefe):
  - `POST /v1/analyze` (geschwärzter Brief-Text → strukturiertes Brief-JSON)
  - `POST /v1/ask` (Brieftext + Frage → kurze Antwort mit RDG-Systemprompt)
  - `POST /v1/draft` (Vorlagen-ID + Antworten + Stil → Brieftext + optionale Rückübersetzung)
  - Kontingent-Prüfung über anonyme App-Attestierung / Abo-Receipt (RevenueCat / StoreKit 2 / Play Billing), ohne Briefinhalte mit Nutzerkonten zu verknüpfen.

---

## 13. Nicht-funktionale Anforderungen

| Bereich | Zielwert für Version 1.0 |
| :--- | :--- |
| **Geschwindigkeit** | Kaltstart der App **< 2,0 s** · Foto bis fertige Brief-Karte **< 10 s** (4G/WLAN) · Volltextsuche über 1.000 Briefe **< 0,3 s** |
| **Offline-Fähigkeit** | Scannen/Speichern, Archiv, Volltextsuche im OCR-Text, Erinnerungen, Vorlagen-Editor, DIN-5008-PDF und Drucken funktionieren **100 % offline**; nur neue KI-Erklärungen warten auf Netz |
| **Speicherbedarf** | Komprimierte Dokumentbilder ca. `250–350 KB` pro Seite + durchsuchbares Original-PDF |
| **Sicherheit** | SQLCipher AES-256 lokal, TLS 1.3 für API-Aufrufe, Zero-Data-Retention auf dem EU-Proxy, keinerlei Werbe- oder Analyse-Tracker für Briefinhalte |
| **DSGVO & EU AI Act** | Ausdrückliche Einwilligung nach Art. 9 DSGVO im Onboarding (O1), Auftragsverarbeitungsvertrag (AVV) mit EU-Rechenzentrum ohne Modelltraining, Datenschutz-Folgenabschätzung (DSFA), KI-Kennzeichnung nach Art. 50 KI-VO |
| **Recht (RDG)** | Strikte Systemanweisung gegen Rechtsbewertung, feste Hinweise im Profil, unter Vorlagen und bei E7/E10 |
| **Geschäftsmodell / Abo** | **Gratis:** Unbegrenzt Scannen, Archiv, Volltextsuche, lokale Erinnerungen + **5 KI-Erklärungen/Monat** (+ 3 Start-Bonus-Erklärungen im ersten Monat). **Fuxpost Plus:** `3,99 €/Monat` oder `34,99 €/Jahr`. **Familie (später):** `6,99 €/Monat`. |

---

## 14. Releaseplan, Abnahme und Entscheidungsvorschläge

### Vier Phasen mit klaren Qualitäts-Toren

1. **Phase 1 – Funktions-Prototyp (2–3 Wochen):** Kamera-Scan mit VisionKit/ML Kit, lokale OCR + Schwärzung, EU-Proxy mit JSON-Schema, Brief-Karte (E4/E5) und Frist-Prüfung (H1/H2). *Tor 1: Kernweg Foto → Brief-Karte läuft unter 10 s.*
2. **Phase 2 – Testversion / MVP (+4 Wochen):** Onboarding (O1–O3), Archiv & Volltextsuche (A1–A6), lokale Erinnerungen (H4), Vorlagen-Antworten + DIN-5008-Druck & Unterschrift (W1–W10, P1), Hell/Dunkel & App-Sperre (P2, P6). *Tor 2: MVP-Abnahmekriterien mit 10–20 Testpersonen erfüllt.*
3. **Phase 3 – Version 1.0 (+6–8 Wochen):** 8 Sprachen inkl. Diktat & Rückübersetzung (E6, W4, P3), Vorlesen (E8), Frag Fuxi Freitext (E7), Schwere-Hinweis (E10), EPC-GiroCode (H6), verschlüsseltes Cloud-Backup & Store-Abo. *Tor 3: Rechtliche Prüfung (DSFA/RDG) + App-Store- & Play-Store-Freigabe.*
4. **Phase 4 – Ausbau (laufend):** Familien-Modus (P7), echter Postversand per Partner (W9), Monatsrückblick (P5), Dokumenten-Mappe, Vertrags-Wecker & Steuer-Paket.

### Funktionen je Version

| Version | Enthaltene Funktions-IDs |
| :--- | :--- |
| **MVP** | **O1–O3** · **E1**, **E2** (Kamera, PDF, Galerie, Share-Sheet), **E3**, **E4**, **E5**, **E6** (Original, Einfach), **E9** (inkl. Werbe-Filter) · **H1–H5**, **H6** (Lastschrift-/Erstattungs-Schutz), **H7** · **W1–W3**, **W6–W10** (Drucken, PDF, E-Mail) · **A1–A3**, **A4** (Volltext), **A5**, **A6** (Original mit Quellen) · **P1** (inkl. Unterschrift-Pad), **P2**, **P4** (Push), **P6** (App-Sperre, Datenschutz-Modus, Sperrbildschirm-Schutz, Daten löschen) |
| **1.0** | **E2** (E-Mail-Adresse, WLAN-Scanner), **E6** (Meine Sprache inkl. „Was muss ich tun?“), **E7** (Frag Fuxi Chips + Freitext), **E8** (Vorlesen), **E10** (Schwere-Hinweis) · **H6** (EPC-GiroCode) · **W4** (Diktieren), **W5** (alle 6 Direktvorlagen), **W6** (Rückübersetzung), **W7** (Absatz-Umschreiben) · **A4** (Alltagssprache-Fragen), **A6** (ZIP-Export) · **P3** (8 Sprachen), **P4** (E-Mail), **P6** (Cloud-Backup) · **Abo** |
| **Später** | **W9** (Echter Brief per Post / Einschreiben) · **A7** (Aufbewahrungs-Tipp) · **P5** (Monatsrückblick), **P7** (Familien-Modus) · Dokumenten-Mappe, Verträge-Übersicht, Steuer-Sammler |

### Checkliste für die MVP-Abnahme (alle 10 Punkte müssen erfüllt sein)

- [ ] Erststart (O1) ist ohne Registrierung in unter 30 Sekunden abgeschlossen; Art.-9-Einwilligung liegt vor.
- [ ] Zweiseitiger Brief ist mit 3 Tipps gescannt; fertige Brief-Karte erscheint in unter 10 Sekunden.
- [ ] Feste und relative Fristen werden korrekt berechnet; `Stimmt` und `Ändern` (inkl. Original-Zitat `quelle`) funktionieren.
- [ ] SEPA-Lastschrift und Steuer-Erstattung werden erkannt, sodass keine versehentliche Doppelzahlung ausgelöst wird.
- [ ] Lokale Erinnerungen feuern 7 Tage vorher, 2 Tage vorher und am Fristtag um 8:00 Uhr – auch im Flugmodus und nach Neustart.
- [ ] Antwort wird aus Vorlage erstellt, mit auf dem Display gezeichneter Unterschrift als DIN-5008-PDF ausgegeben und im Vorgang (`In Arbeit`) protokolliert.
- [ ] Volltextsuche findet ein Wort mitten aus dem Originaltext in unter 0,5 s und markiert es gelb.
- [ ] Korrigierter Ordner-Vorschlag wird gelernt: der nächste Brief desselben Absenders landet automatisch im gewählten Ordner.
- [ ] Hell- und Dunkel-Modus erreichen auf jedem Screen ≥ 4,5 : 1 Textkontrast; App-Sperre und lokaler Datenschutz-Modus sind aktiv.
- [ ] Nutzertest mit 10–20 Personen: Mindestens 8 von 10 meistern Scannen, Erinnern und Antworten ohne Hilfestellung.

### Empfehlungen zu den offenen Fragen aus v2

| Offene Frage aus v2 | Empfohlene Entscheidung für MVP / 1.0 |
| :--- | :--- |
| **1. App-Oberfläche (Menüs/Knöpfe) ebenfalls übersetzen?** | **MVP:** Deutsche UI + mehrsprachige Erklärungen. **Ab 1.0:** UI-Lokalisierung (i18n-Strings) zumindest für **Englisch, Türkisch, Persisch und Arabisch** mitliefern (~120 kurze UI-Begriffe), da dies die Hürde für Persona Reza drastisch senkt. Wichtig: Amtliche Fachbegriffe wie *„Bescheid“* oder *„Aktenzeichen“* in Klammern auf Deutsch stehen lassen, damit der Abgleich mit dem Papier gelingt. |
| **2. Welches KI-Modell & EU-Hosting mit AVV?** | **Empfehlung:** Primär **Mistral Small/Medium (EU-Hosting Paris)** oder **Gemini Flash / GPT-4o-mini über Google Cloud Vertex AI (`europe-west3` Frankfurt) bzw. Azure OpenAI (`Sweden Central`)** mit abgeschlossenem AVV, deaktiviertem Abuse-Logging / Zero-Data-Retention. Kosten liegen bei ca. `0,1–0,3 Cent` pro Brief. |
| **3. Partner für echten Briefversand (Später)?** | Deutsche Hybridpost-APIs mit DSGVO-AVV wie **LetterXpress**, **Pingen (DE/EU)** oder **Deutsche Post ePostbusiness API** (Standardbrief national ca. `1,49–1,99 €` Endkundenpreis inkl. Druck, Kuvert & Porto; Einwurf-Einschreiben optional zubuchbar). |
| **4. Einladung im Familien-Modus ohne Klartext-Server?** | **Ende-zu-Ende-Verschlüsselung per QR-Code / Einladungslink mit Schlüssel-Fragment (`#key=...`):** Der Brief-Inhaber erzeugt ein Vorgangs-Schlüsselpaar; das verschlüsselte Paket wird über einen Ende-zu-Ende-verschlüsselten Relay synchronisiert, bei dem der Server den Schlüssel im URL-Fragment technisch nie sieht. |
| **5. Markenprüfung & Domain „Fuxpost“?** | Vor Store-Einreichung (Phase 2) Wortmarken-Recherche im **DPMAregister** & **TMview (EUIPO)** für Nizza-Klassen **9** (Software/Apps) und **42** (SaaS/KI) durchführen und `fuxpost.de` / `fuxpost.app` registrieren. |
| **6. Beratungsstellen beim Schwere-Hinweis (E10)?** | Kuratierte, offline mitgelieferte JSON-Basisliste offizieller bundesweiter Portale (**Verbraucherzentrale.de**, **Deutscher Mieterbund**, **Bundesarbeitsgemeinschaft Schuldnerberatung**, **Bundesrechtsanwaltskammer Anwaltssuche**) verknüpft mit der Postleitzahl aus `Profil › PLZ` – kein Pflegeaufwand für tausende Einzeladressen nötig. |
| **7. Reichen 5 Gratis-Erklärungen pro Monat?** | **5 pro Monat dauerhaft + einmalig 3 Willkommens-Scans im ersten Monat (= 8 im Startmonat).** So können Testpersonen und Neukunden am ersten Tag gleich einen kleinen Stapel alter Briefe testen, ohne sofort in eine Paywall zu laufen. |
