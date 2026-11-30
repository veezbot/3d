// VeezBot - veezbot.com
// The viewer site (TanStack Start). Dev: models evaluated live (scripts/vite-models.mjs). Build: a static-data site
// reading the GLBs `pnpm build` wrote under public/models/.

import { defineConfig } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteReact from '@vitejs/plugin-react'
import { liveModels } from './scripts/vite-models.mjs'

export default defineConfig(({ command }) => ({
  resolve: { tsconfigPaths: true },
  envPrefix: ['VITE_', 'WEB_'], // WEB_URL: veezbot.com's pages, the local web app in dev (.env.local)
  server: {
    port: Number(process.env.PORT) || 4312,
    strictPort: true,
  },
  plugins: [
    command === 'serve' ? liveModels() : null,
    tanstackStart(),
    command === 'build' ? nitro() : null,
    viteReact(),
  ],
}))
