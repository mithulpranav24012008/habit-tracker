import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Relative paths, so the app works from any folder, such as /habit-tracker/ on GitHub Pages.
  base: './',
  // Fixed ports: a browser keeps data per address, so a new port would look like an empty app.
  server: { port: 5199, strictPort: true },
  preview: { port: 4199, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        name: 'Unbroken habit tracker',
        short_name: 'Unbroken',
        description: 'Tick off your habits and keep the chain going. Works offline, no account.',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#eef3f2',
        theme_color: '#eef3f2',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
