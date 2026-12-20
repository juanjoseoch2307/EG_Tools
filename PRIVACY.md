# Privacy Policy — EG Tools

_Last updated: December 20, 2026_

**EG Tools** is an open-source, 100% client-side browser extension. It is designed with a local-first architecture and does not operate any backend server.

## Data Collection

**EG Tools does not collect, transmit, sell, or share any personal data.**

- No analytics, telemetry, crash reporting, or tracking scripts.
- No Epic Games credentials, passwords, cookies, or session tokens are read, stored, or transmitted.
- No browsing history outside `https://store.epicgames.com/*` is ever accessed.

## Local Storage

EG Tools stores only the following minimal state locally in your browser via `browser.storage.local`:

- Public free-game metadata fetched from Epic Games Store endpoints (titles, images URLs, promotion dates, slugs).
- Lists of game IDs you manually marked as claimed or ignored, plus IDs already notified.
- Your extension preferences (UI language `en`/`es`, notification toggle, Epic Mobile toggle, check interval, ignored visibility) and a boolean sign-in indicator derived from the public UI on `store.epicgames.com`.

All local data stays exclusively on your device and is deleted automatically if you uninstall the extension or clear extension storage.

## Network Requests

The extension communicates directly from your browser only with official Epic Games Store domains required for its functionality:

- `https://store-site-backend-static-ipv4.ak.epicgames.com/*` — public PC free-game promotions feed.
- `https://egs-platform-service.store.epicgames.com/*` — public Epic Games Mobile promotions feed (optional, can be disabled in Settings).
- `https://store.epicgames.com/*` — store page checkout helper and public product mapping lookup.

## Permissions Justification

- `storage`: Persist local game metadata, claim/ignored states, and user settings on your device.
- `alarms`: Periodically check for newly released free games while keeping idle memory near 0 MB.
- `notifications`: Display browser notifications when new unclaimed free games go live (optional).
- `host_permissions` (strictly scoped to Epic Games Store domains above): Fetch public promotion feeds and run the visual checkout helper exclusively on `store.epicgames.com`.

## Unofficial Disclaimer

EG Tools is an independent open-source project and is not affiliated with, endorsed by, or sponsored by Epic Games.

## Contact

For questions or privacy concerns, open an issue in the public repository:
https://github.com/juanjoseoch2307/EG_Tools/issues
