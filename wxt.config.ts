import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: ({ browser }) => ({
    name: 'EG Tools',
    description:
      'Lightweight, local-first tracker and checkout helper for weekly free games on Epic Games Store (unofficial).',
    permissions: ['storage', 'alarms', 'notifications'],
    host_permissions: [
      'https://store-site-backend-static-ipv4.ak.epicgames.com/*',
      'https://egs-platform-service.store.epicgames.com/*',
      'https://store.epicgames.com/*',
    ],
    ...(browser === 'firefox'
      ? {
          browser_specific_settings: {
            gecko: {
              id: 'eg-tools@egtools.open-source',
              strict_min_version: '140.0',
              data_collection_permissions: {
                required: ['none'],
              },
            },
          },
        }
      : {}),
  }),
  vite: () => ({
    plugins: [preact(), tailwindcss()],
  }),
});
