// VeezBot - veezbot.com
// PNG renders with the viewer's own three.js scene: a headless browser opens scripts/render/render.html, the build
// hands it each model's GLB and saves the canvas. Uses the installed Chrome or Edge (playwright-core downloads
// none); headless-gl in Node was rejected, its native build is fragile on Windows and in CI.

import { createServer } from 'node:http'
import { chromium } from 'playwright-core'
import { serveStatic } from './http.mjs'

const CHANNELS = ['chrome', 'msedge']
// Lets WebGL fall back to software rendering on a machine (CI) without GPU.
const BROWSER_ARGS = ['--enable-unsafe-swiftshader']

const launchBrowser = async () => {
  const failures = []
  for (const channel of CHANNELS) {
    try {
      return await chromium.launch({ channel, args: BROWSER_ARGS })
    } catch (error) {
      failures.push(`${channel}: ${error.message.split('\n')[0]}`)
    }
  }
  throw new Error(`PNG renders need Chrome or Edge installed.\n${failures.join('\n')}`)
}

// Returns { render(glb) -> PNG Buffer, close() }. glb: a Buffer of models.mjs toGlb.
export const openRenderer = async () => {
  const server = createServer((req, res) => {
    if (!serveStatic(res, new URL(req.url, 'http://localhost').pathname)) res.writeHead(404).end()
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const browser = await launchBrowser()
  const page = await browser.newPage()
  page.on('pageerror', (error) => console.error(`[render page] ${error.message}`))
  page.on('console', (msg) => msg.type() === 'error' && console.error(`[render page] ${msg.text()}`))
  await page.goto(`http://127.0.0.1:${server.address().port}/render.html`)
  await page.waitForFunction(() => typeof window.renderModel === 'function')
  console.log(`[render] ${browser.browserType().name()} ${browser.version()} ready`)

  return {
    render: async (glb) => {
      const dataUrl = await page.evaluate((b) => window.renderModel(b), glb.toString('base64'))
      return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
    },
    close: async () => {
      await browser.close()
      server.close()
    },
  }
}
