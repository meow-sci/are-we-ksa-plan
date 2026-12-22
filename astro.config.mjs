import { defineConfig } from 'astro/config'
import react from '@astrojs/react'

const pages = process.env.PAGES_URL ? new URL(process.env.PAGES_URL) : undefined

export default defineConfig({
  output: 'static',
  site: pages?.origin,
  base: pages?.pathname ?? '/',
  integrations: [react()],
  vite: { worker: { format: 'es' } },
})
