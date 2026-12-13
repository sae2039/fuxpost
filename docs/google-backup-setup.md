# Google-Sicherung einrichten

Die automatische Sicherung speichert deine verschlüsselte Sicherung im versteckten App-Ordner deines Google Drive (`drive.appdata`).
Dafür braucht Fuxpost ein Google-Cloud-Projekt mit Anmeldedaten. Der Fehler **„Access blocked: … has not completed the Google verification process“ (Error 403: access_denied)** entsteht, wenn das Projekt noch im **Testmodus** ist und dein Google-Konto nicht als Testnutzer eingetragen ist. Das ist eine Einstellung in der Google Cloud Console, nicht im App-Code.

## 1. Zustimmungsbildschirm (behebt den Fehler 403)

1. [Google Cloud Console](https://console.cloud.google.com/) öffnen und das Projekt von Fuxpost wählen.
2. **APIs & Dienste → OAuth-Zustimmungsbildschirm** (bzw. **Google Auth Platform → Zielgruppe**).
3. Eine von zwei Möglichkeiten:
   - **Testnutzer:** unter „Testnutzer“ jedes Google-Konto eintragen, das die Sicherung benutzen soll (z. B. dein eigenes). Bis zu 100 Konten, die Anmeldung bleibt im Testmodus 7 Tage gültig.
   - **Veröffentlichen:** „Status: In Produktion“ setzen. Der Bereich `drive.appdata` gilt als nicht sensibel, eine Prüfung durch Google ist dafür in der Regel nicht nötig.
4. Unter **Datenzugriff** muss der Bereich `https://www.googleapis.com/auth/drive.appdata` stehen.
5. Google Drive API aktivieren: **APIs & Dienste → Bibliothek → „Google Drive API“ → Aktivieren**.

## 2. OAuth-Client-IDs (zwei Stück)

| Typ | Wofür | Angaben |
|---|---|---|
| **Webanwendung** | liefert die `webClientId` der App | keine Weiterleitungs-URI nötig |
| **Android** | erlaubt die Anmeldung auf dem Handy | Paketname `app.fuxpost`, SHA-1-Fingerabdruck des Signaturschlüssels |

- Die **Web-Client-ID** kommt in die Datei `.env` im Projektordner: `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<id>.apps.googleusercontent.com`. Danach die App neu bauen.
- Den **SHA-1** des Debug-Schlüssels zeigt `keytool -list -v -keystore android/app/debug.keystore -alias androiddebugkey -storepass android` (nur für Entwicklungs-Builds).
  Für eine Play-Store-Version kommt zusätzlich der SHA-1 des **App-Signaturschlüssels** aus der Play Console (Release → Einrichtung → App-Signatur) als weiterer Android-Client.
- Fehler `DEVELOPER_ERROR` heißt: Paketname oder SHA-1 passen nicht zum Android-Client.

## 3. Prüfen

1. Anmeldeseite → „Mit Google anmelden“, oder Profil → Sicherung → Google Drive → „Automatische Sicherung einrichten“.
2. Die Google-Anmeldung zeigt dein Konto, danach vergibst du ein Sicherungspasswort. Ohne es ist die Sicherung nicht lesbar – gut aufbewahren.
