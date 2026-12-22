# Remote Station Catalog (0 €/Monat über GitHub Pages)

Jede Radio-App prüft beim Start im Hintergrund per HTTPS + `ETag` (`If-None-Match`):
`https://astronlabs.dev/catalog/<app-slug>/stations.json`

## Stream reparieren oder neuen Sender + Logo hinzufügen (ohne Play-Store-Update)
1. Öffne `catalog/<app-slug>/stations.json`.
2. Ändere eine defekte `streamUrl` **oder** füge einen neuen Sender hinzu (neue Remote-Streams bevorzugt per **HTTPS**, damit sie ohne Update von `network_security_config.xml` abspielbar sind):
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
3. Lege das Logo unter `catalog/<app-slug>/logos/neuer-sender.png` ab (gemäß Logo-Spezifikation unten).
4. Erhöhe optional `"version"` um `1`.
5. `git add . && git commit -m "Update catalog" && git push`

Innerhalb von ~30–90 Sekunden erhalten alle Nutzer beim nächsten App-Start automatisch die neue Senderliste inkl. neuem Logo.

---

## Logo-Spezifikation (gilt identisch für lokale Assets UND Remote-Katalog)

Damit jedes Logo in der **Senderliste (`56dp`)** und in der **Stations-/Player-Ansicht (`232dp`)** gestochen scharf und randlos in den Platzhalter passt:

- **Ausgabeformat:** Quadratisches **`512×512 px` PNG** (RGB, `1:1`), gespeichert unter:
  - Lokal in der App: `app/src/main/assets/logos/<id>.png`
  - Remote-Katalog: `catalog/<app-slug>/logos/<id>.png` (referenziert über `logoUrl`: `https://astronlabs.dev/catalog/<app-slug>/logos/<id>.png`)
- **Mindest-Quellauflösung:** **Echte Quellauflösung `≥ 256×256 px`** anstreben (absolutes Minimum `180×180 px`). **Niemals** winzige `16–64 px` `.ico`-Favicons blind auf `512×512` hochskalieren! Bessere Quellen nutzen: offizielle Sender-Website (`apple-touch-icon`, `og:image`), Wikimedia Commons, Radio Browser API.
- **Randloser Zuschnitt (1:1-Match):**
  - Einfarbige und transparente Außenränder vor dem Speichern automatisch beschneiden.
  - Nahezu quadratische Logos (Seitenverhältnis `0,78–1,28`) zentriert auf `1:1` zuschneiden und vollflächig auf `512×512 px` skalieren.
  - Breite/hohe Banner-Logos mit max. `~3 %` Sicherheitsabstand auf `512×512 px` zentrieren.
  - **Weiß-auf-Transparent-Prüfung:** Bei transparenten PNGs mit überwiegend hellen/weißen Pixeln (Durchschnittshelligkeit `> 185`) auf dunklem Hintergrund (`#141C2E`) statt Weiß rendern, damit das Logo nicht unsichtbar wird.
- **UI-Darstellung:** `StationLogo.kt` rendert alle Logos (lokal & remote) mit **`ContentScale.Crop`** ohne Innen-Padding.
