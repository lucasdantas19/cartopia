import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  const origin = env.VITE_WEB_URL || env.VITE_API_URL
  return {
    plugins: [
      react(),
      {
        name: 'cartopia-social-preview',
        transformIndexHtml(html) {
          const image = origin ? new URL('/icon-512.png', origin).href : '/icon-512.png'
          return {
            html,
            tags: [
              { tag: 'meta', attrs: { property: 'og:image', content: image } },
              { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Cartopia' } },
              { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary' } },
            ],
          }
        },
      },
    ],
    build: {
      // O MapLibre é carregado sob demanda e gera um vendor chunk maior por design.
      chunkSizeWarningLimit: 1200,
    },
  }
})
