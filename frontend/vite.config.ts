import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import unocss from 'unocss/vite'
import nested from 'postcss-nested'

// https://vitejs.dev/config/
export default defineConfig({
  base: './',
  server: {
    // Wails loads the page from wails://wails.localhost:34115, so Vite would
    // otherwise derive ws://wails.localhost:34115 for HMR. WKWebView's ATS
    // blocks that insecure WebSocket; use localhost, which the Wails dev
    // server proxies to Vite.
    hmr: {
      host: 'localhost',
      protocol: 'ws',
    },
  },
  plugins: [
    react(),
    unocss(),
  ],
  resolve: {
    alias: [
      { find: '@', replacement: resolve(__dirname, './src') },
      { find: '@wailsjs', replacement: resolve(__dirname, './wailsjs') },
    ],
  },
  css: {
    postcss: {
      plugins: [
        nested(),
      ],
    },
  },
})
