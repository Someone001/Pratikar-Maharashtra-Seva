import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { execSync } from 'node:child_process';

function getBuildVersion(): string {
  try {
    const sha = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    const date = new Date().toISOString().slice(0, 10);
    return `${sha} (${date})`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const appBuildVersion = getBuildVersion();

function normalizeBasePath(raw: string | undefined): string {
  const trimmed = (raw ?? '/').trim();
  if (!trimmed || trimmed === './') return '/';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.endsWith('/') ? withLeading : `${withLeading}/`;
}

const basePath = normalizeBasePath(process.env.VITE_BASE_PATH);

export default defineConfig({
  base: basePath,
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(appBuildVersion),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      base: basePath,
      scope: basePath,
      includeAssets: [
        'icons/notes-favicon.svg',
        'icons/notes-apple-touch-icon.png',
        'offline.html',
        'icons/notes-*.png',
      ],
      manifest: {
        id: basePath,
        name: 'Notes',
        short_name: 'Notes',
        description: 'Simple notes',
        lang: 'en',
        theme_color: '#FAF6EE',
        background_color: '#FAF6EE',
        display: 'standalone',
        orientation: 'portrait',
        scope: basePath,
        start_url: `${basePath}#/`,
        icons: [
          {
            src: 'icons/notes-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/notes-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/notes-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json,webmanifest}'],
        globIgnores: ['**/icons/icon-*.png', '**/favicon.svg', '**/apple-touch-icon.png'],
        navigateFallback: `${basePath}index.html`,
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
