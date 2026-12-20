# EG Tools

> **Disclaimer:** EG Tools is an unofficial, open-source browser extension and is not affiliated with, endorsed by, or sponsored by Epic Games.

EG Tools is a lightweight, low-RAM, 100% client-side cross-browser extension (Chrome, Brave, Edge, Firefox) for tracking and claiming weekly free games on the Epic Games Store (PC and Mobile).

## Features

- **Weekly Free Games Catalog:** View currently free and upcoming Epic Games Store titles with live countdown timers and platform badges (`PC` / `Mobile`).
- **Low-RAM Idle-First Architecture:** Event-driven Manifest V3 background worker using `alarms` (~0 MB idle RAM), ephemeral Preact popup (~90 kB total bundle), and Vanilla TypeScript content script strictly scoped to `https://store.epicgames.com/*`.
- **Express Claim & Checkout Helper:** Open a compact checkout window directly to Epic's purchase flow (or game page for vaulted Mystery Games), highlight the claim button, detect when Epic confirms _"Add to library / In Library"_, mark the game claimed automatically, and close the express window.
- **Notifications & Toolbar Badge:** Get notified when new free titles go live and see the remaining unclaimed count on the toolbar icon.
- **Local Tracking, Settings & i18n:** Mark games as claimed or ignored in `storage.local`, customize check frequency/notifications/Mobile feed, and switch seamlessly between English (`en`) and Spanish (`es`).

## Privacy & Security

- Zero backend servers, zero analytics, and zero telemetry.
- Never collects, transmits, or stores Epic Games credentials or session tokens.
- Never automates authentication or bypasses CAPTCHAs/anti-bot protections — you always sign in and complete security checks directly in your browser.
- See [PRIVACY.md](./PRIVACY.md) for the full privacy policy.

## Installation (Manual / Local Build)

### Chrome, Brave, Edge (Chromium MV3)

1. Download the Chromium ZIP from [GitHub Releases](https://github.com/juanjoseoch2307/EG_Tools/releases) (or build locally with `pnpm build`).
2. Extract the archive (or use `.output/chrome-mv3`).
3. Open `chrome://extensions` (or `brave://extensions` / `edge://extensions`).
4. Enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

### Firefox (MV3)

1. Download the Firefox ZIP from [GitHub Releases](https://github.com/juanjoseoch2307/EG_Tools/releases) (or build locally with `pnpm build:firefox`).
2. Extract the archive (or use `.output/firefox-mv3`).
3. Open `about:debugging#/runtime/this-firefox`.
4. Click **Load Temporary Add-on...** and select the `manifest.json` file inside the extracted folder.

## Development

```bash
pnpm install
pnpm dev            # Run Chromium dev server
pnpm dev:firefox    # Run Firefox MV3 dev server
pnpm check          # Biome lint + format check
pnpm typecheck      # TypeScript strict typecheck
pnpm test           # Vitest unit tests
pnpm build          # Production Chromium MV3 build
pnpm build:firefox  # Production Firefox MV3 build
pnpm zip            # Package Chromium store ZIP
pnpm zip:firefox    # Package Firefox store ZIP
```

## License

[MIT](./LICENSE)
