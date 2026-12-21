# Remote Station Catalog (0 €/Monat über GitHub Pages)

Jede Radio-App prüft beim Start im Hintergrund per HTTPS + `ETag` (`If-None-Match`):
`https://astronlabs.dev/catalog/<app-slug>/stations.json`

## Stream reparieren oder neuen Sender + Logo hinzufügen (ohne Play-Store-Update)
1. Öffne `catalog/<app-slug>/stations.json`.
2. Ändere eine defekte `streamUrl` **oder** füge einen neuen Sender hinzu:
   ```json
   {
     "id": "neuer-sender",
     "name": "Neuer Sender FM",
     "streamUrl": "https://stream.example.com/live.mp3",
     "genre": "Pop",
     "description": "Live hits",
     "logoUrl": "https://astronlabs.dev/catalog/<app-slug>/logos/neuer-sender.png",
     "category": "POP"
   }
   ```
3. Lege das Logo (256×256 PNG) unter `catalog/<app-slug>/logos/neuer-sender.png` ab.
4. Erhöhe optional `"version"` um `1`.
5. `git add . && git commit -m "Update catalog" && git push`

Innerhalb von ~30 Sekunden erhalten alle Nutzer beim nächsten App-Start automatisch die neue Senderliste inkl. neuem Logo.
