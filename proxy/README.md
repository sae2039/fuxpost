# Fuxpost-Proxy

Ein kleiner, zustandsloser Dienst zwischen App und KI-Anbieter. Er hält den API-Schlüssel und speichert keine Briefinhalte. Der Text, den er bekommt, ist auf dem Handy bereits geschwärzt.

## Endpunkt

`POST /v1/analyze` mit `{ "text": "<geschwärzter Brieftext>" }`. Die Antwort ist JSON nach `src/domain/analysisSchema.ts`. Die App und der Proxy prüfen beide mit demselben Schema.

| Status | Bedeutung |
|---|---|
| 200 | Analyse gültig |
| 400 | `text` fehlt oder das JSON ist ungültig |
| 401 | App-Token fehlt oder ist falsch |
| 413 | Text oder Body zu groß (über 100 KB) |
| 429 | Mehr als `MAX_PER_MINUTE` Anfragen pro Minute von derselben Adresse |
| 502 | Die Antwort des KI-Anbieters ist ungültig oder der Anbieter ist nicht erreichbar |

## Starten

```
UPSTREAM_URL=https://api.mistral.ai/v1 UPSTREAM_MODEL=mistral-small-latest UPSTREAM_KEY=... PROXY_TOKEN=... npm run proxy
```

- `PROXY_TOKEN` (Pflicht): Die App schickt ihn als `Authorization: Bearer …` mit (`EXPO_PUBLIC_PROXY_TOKEN`). Er steckt in der App und ist deshalb kein echtes Geheimnis. Er hält beiläufige Fremdnutzung ab. Mehr Schutz geben App Attest bzw. Play Integrity.
- `MAX_PER_MINUTE`: Anfragen pro Adresse und Minute, Standard `30`. Der Zähler liegt nur im Speicher.

- `UPSTREAM_URL`: OpenAI-kompatibler Endpunkt, zum Beispiel Mistral (EU), Azure OpenAI oder Vertex AI. Er muss `response_format: json_schema` können.
- `PORT`: Standard `8787`.
- Der Proxy sendet `store: false` an den Anbieter. Zero-Data-Retention und den AVV regelst du beim Anbieter.

## Deploy

Der Dienst ist reines Node (`node:http`) ohne Datenbank. Er läuft auf jedem Node-Host in der EU, zum Beispiel Hetzner Frankfurt oder Cloud Run `europe-west3`, und auch als Cloud Function.
