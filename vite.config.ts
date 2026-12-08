import { defineConfig, type Plugin } from 'vite';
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

function neutralManifestPlugin(scopePath: string): Plugin {
  return {
    name: 'pratikar-neutral-manifest',
    generateBundle() {
      const notesManifest = {
        name: 'Notes',
        short_name: 'Notes',
        description: 'Personal notes and checklists',
        lang: 'en',
        theme_color: '#FAF6EE',
        background_color: '#FAF6EE',
        display: 'standalone',
        orientation: 'portrait',
        scope: scopePath,
        start_url: `${scopePath}#/notes`,
        icons: [
          {
            src: `${scopePath}icons/notes-192x192.png`,
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: `${scopePath}icons/notes-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: `${scopePath}icons/notes-maskable-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      };

      this.emitFile({
        type: 'asset',
        fileName: 'manifest-notes.webmanifest',
        source: JSON.stringify(notesManifest, null, 2),
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: basePath,
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(appBuildVersion),
  },
  plugins: [
    react(),
    neutralManifestPlugin(basePath),
    VitePWA({
      registerType: 'prompt',
      base: basePath,
      scope: basePath,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'offline.html', 'icons/*.png'],
      manifest: {
        name: 'Pratikar - NCII Takedown & Evidence Vault',
        short_name: 'Pratikar',
        description:
          'Privacy-first offline companion for India 24-hour intimate-image takedown rule and tamper-evident evidence logging',
        lang: 'en',
        theme_color: '#1D4ED8',
        background_color: '#FFFFFF',
        display: 'standalone',
        orientation: 'portrait',
        scope: basePath,
        start_url: `${basePath}#/`,
        icons: [
          {
            src: 'icons/icon-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,json,webmanifest}'],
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
