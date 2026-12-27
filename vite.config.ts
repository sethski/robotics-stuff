import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /three[\\/]build[\\/]three\.core/, priority: 2 },
            { name: 'react', test: /[\\/]node_modules[\\/](react|react-dom)[\\/]/ },
            { name: 'renderer', test: /three[\\/]build[\\/]three\.module/ },
            { name: 'syntax', test: /[\\/]@lezer[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      injectRegister: 'script-defer',
      manifest: {
        name: 'RoboArena — Robotics Studio',
        short_name: 'RoboArena',
        theme_color: '#16191e',
        background_color: '#16191e',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,svg,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
})
