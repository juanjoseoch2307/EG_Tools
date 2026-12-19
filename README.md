# EG Tools

> **Disclaimer:** EG Tools is an unofficial, open-source browser extension and is not affiliated with, endorsed by, or sponsored by Epic Games.

EG Tools is a lightweight, low-RAM, 100% client-side cross-browser extension (Chrome, Edge, Firefox) for tracking and claiming weekly free games on the Epic Games Store (PC and Mobile).

## Features

- **Weekly Free Games Catalog:** View currently free and upcoming Epic Games Store titles with countdown timers and platform badges (`PC` / `Mobile`).
- **Low-RAM Idle-First Architecture:** Event-driven Manifest V3 background worker using `alarms` (~0 MB idle RAM), ephemeral Preact popup, and Vanilla TypeScript content script strictly scoped to `https://store.epicgames.com/*`.
- **Notifications & Toolbar Badge:** Get notified when new free titles go live and see the remaining unclaimed count on the toolbar icon.
- **1-Click Store Access & Checkout Helper:** Open store pages directly and use a minimal visual helper on `store.epicgames.com` while keeping all logins, 2FA, and security checks manual in your browser.
- **Local Tracking & i18n:** Mark games as claimed or ignored locally in `storage.local` with full English (`en`) and Spanish (`es`) support.

## Privacy & Security

- Zero backend servers and zero analytics/telemetry.
- Never collects, transmits, or stores Epic Games credentials or session tokens.
- Never automates authentication or bypasses CAPTCHAs/anti-bot protections.

## Development

```bash
pnpm install
pnpm dev            # Run Chromium dev build
pnpm dev:firefox    # Run Firefox dev build
pnpm check          # Biome lint + format check
pnpm typecheck      # TypeScript strict typecheck
pnpm test           # Vitest unit tests
pnpm build          # Production Chromium build
pnpm build:firefox  # Production Firefox build
pnpm zip            # Package Chromium ZIP
pnpm zip:firefox    # Package Firefox ZIP
```

## License

[MIT](./LICENSE)
