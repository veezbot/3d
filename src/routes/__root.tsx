// VeezBot - veezbot.com
// Page shell of the viewer site.

import type { ReactNode } from 'react'
import { HeadContent, Outlet, Scripts, createRootRoute } from '@tanstack/react-router'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'VeezBot 3D — the robot in 3D' },
      { name: 'description', content: 'The 3D models of the VeezBot robot: printed parts, hardware and assemblies. Turn them, take them apart, measure them.' },
      { name: 'theme-color', content: '#00C2FF' },
      { property: 'og:site_name', content: 'VeezBot' },
      { property: 'og:title', content: 'VeezBot 3D — the robot in 3D' },
      { property: 'og:image', content: 'https://veezbot.com/og.png' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32.png' },
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32 16x16' },
      { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
    ],
  }),
  component: () => <Outlet />,
  notFoundComponent: () => <p>404</p>,
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
