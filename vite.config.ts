import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon.svg', 'icons/maskable.svg', 'paper-grain.svg'],
      manifest: {
        name: 'CoretUang — Buku Kas Sketsa',
        short_name: 'CoretUang',
        description: 'Pencatat keuangan pribadi offline-first bergaya buku catatan sketsa dengan AI & Google Sheets Sync.',
        lang: 'id',
        theme_color: '#FCF9F2',
        background_color: '#FCF9F2',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          },
          {
            src: '/icons/maskable.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'maskable'
          }
        ],
        shortcuts: [
          {
            name: 'Catat Cepat',
            short_name: 'Catat',
            description: 'Tambah pengeluaran atau pemasukan baru',
            url: '/?action=quick-add',
            icons: [{ src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' }]
          },
          {
            name: 'Transfer Dompet',
            short_name: 'Transfer',
            description: 'Pindahkan saldo antar dompet',
            url: '/?action=transfer',
            icons: [{ src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' }]
          },
          {
            name: 'Scan Struk AI',
            short_name: 'Scan Struk',
            description: 'Foto struk belanja dengan AI',
            url: '/?action=scan-receipt',
            icons: [{ src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' }]
          }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'google-fonts-stylesheets'
            }
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 24 * 365
              }
            }
          }
        ]
      }
    })
  ],
  build: {
    target: 'esnext'
  },
  test: {
    environment: 'jsdom',
    globals: true
  }
});
