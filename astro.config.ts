import tailwindcss from '@tailwindcss/vite';
import { AstroPWAIntegration as offline } from '@vite-pwa/astro';
import { defineConfig } from 'astro/config';
import { openPage } from './src/lib/page-handler.ts';

const base = process.env['BASE_PATH'] ?? '/';
const root = `${base.replace(/\/$/, '')}/`;

export default defineConfig({
  site: process.env['SITE_URL'] ?? 'http://localhost:4321',
  base,
  trailingSlash: 'never',
  build: { format: 'file' },
  vite: { plugins: [tailwindcss()] },
  integrations: [
    offline({
      // src/layouts/Base.astro registers the worker itself, so an update never reloads a page someone is reading.
      injectRegister: false,
      scope: root,
      base: root,
      manifest: {
        name: 'But What About',
        short_name: 'What About',
        description: 'Answers to arguments against veganism, with the sources checked.',
        lang: 'en-GB',
        start_url: root,
        scope: root,
        display: 'standalone',
        theme_color: '#3a174d',
        background_color: '#3a174d',
        icons: [
          { src: `${root}icon-192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${root}icon-512.png`, sizes: '512x512', type: 'image/png' },
          { src: `${root}icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      generateSW: {
        globPatterns: ['**/*.{html,css,js,svg,woff2}'],
        globIgnores: ['**/archivo-vietnamese-*'],
        // This replaces the plugin's own address rewriting, which breaks the home page under a sub-path. Pages are saved
        // with "?saved" on the end, or the worker would use the saved page before the rule below could run.
        manifestTransforms: [
          (entries) => ({
            manifest: entries.map((entry) => (entry.url.endsWith('.html') ? { ...entry, url: `${entry.url}?saved` } : entry)),
          }),
        ],
        ignoreURLParametersMatching: [/^q$/, /^utm_/, /^fbclid$/, /^gclid$/],
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: null,
        runtimeCaching: [{ urlPattern: ({ request }) => request.mode === 'navigate', handler: openPage }],
      },
    }),
  ],
});
