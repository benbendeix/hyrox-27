# HYROX 27

Persönliche Web-App (PWA) fürs iPhone. Die Inhalte liegen verschlüsselt (AES-256-GCM) in `data/cockpit.enc.json` und sind nur mit Schlüssel lesbar.

**Installieren:** Link in Safari öffnen → Teilen → „Zum Home-Bildschirm“ → App öffnen → Schlüssel eingeben.

- Reines HTML/CSS/JS, kein Build-Schritt. Diagramme: D3 (ISC-Lizenz).
- Daten packen: `HYROX_KEY=… node tools/bundle.mjs pack <ordner>`
