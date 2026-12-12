# Fuxpost-Proxy

Ein kleiner, zustandsloser Dienst zwischen App und KI-Anbieter. Er hält den API-Schlüssel und speichert keine Briefinhalte. Der Text, den er bekommt, ist auf dem Handy bereits geschwärzt.

## Endpunkt

`POST /v1/analyze` mit `{ "text": "<geschwärzter Brieftext>" }`. Die Antwort ist JSON nach `src/domain/analysisSchema.ts`. Die App und der Proxy prüfen beide mit demselben Schema.

| Status | Bedeutung |
|---|---|
| 200 | Analyse gültig |
| 400 | `text` fehlt oder das JSON ist ungültig |
| 413 | Text oder Body zu groß (über 100 KB) |
| 502 | Die Antwort des KI-Anbieters ist ungültig oder der Anbieter ist nicht erreichbar |

## Starten

```
UPSTREAM_URL=https://api.mistral.ai/v1 UPSTREAM_MODEL=mistral-small-latest UPSTREAM_KEY=... npm run proxy
```

- `UPSTREAM_URL`: OpenAI-kompatibler Endpunkt, zum Beispiel Mistral (EU), Azure OpenAI oder Vertex AI. Er muss `response_format: json_schema` können.
- `PORT`: Standard `8787`.
- Der Proxy sendet `store: false` an den Anbieter. Zero-Data-Retention und den AVV regelst du beim Anbieter.

## Deploy

Der Dienst ist reines Node (`node:http`) ohne Datenbank. Er läuft auf jedem Node-Host in der EU, zum Beispiel Hetzner Frankfurt oder Cloud Run `europe-west3`, und auch als Cloud Function.
