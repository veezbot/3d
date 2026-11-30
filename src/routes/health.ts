// VeezBot - veezbot.com
// Health check of the deployed site: the version the deploy baked in.

import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/health')({
  server: {
    handlers: {
      GET: () => Response.json({ version: process.env.APP_VERSION ?? 'dev' }),
    },
  },
})
