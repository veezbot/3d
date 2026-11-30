// VeezBot - veezbot.com
// Static files of the build's render page (scripts/render/, the viewer's shared scene) and three itself.

import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { root } from './models.mjs'

const PAGES_DIRS = [join(root, 'scripts/render'), join(root, 'src/features/viewer/client')]
const THREE_DIR = join(root, 'node_modules/three')
const MIME = { '.html': 'text/html', '.js': 'text/javascript' }

const serveFile = async (res, path) => {
  try {
    const body = await readFile(path)
    res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    res.end(body)
  } catch {
    res.writeHead(404).end()
  }
}

// Returns false when the path is not a static file, for the caller to answer.
export const serveStatic = (res, pathname) => {
  const [dirs, file] = pathname.startsWith('/three/')
    ? [[THREE_DIR], pathname.slice('/three/'.length)]
    : [PAGES_DIRS, pathname === '/' ? 'render.html' : pathname.slice(1)]
  const path = dirs.map((dir) => [dir, normalize(join(dir, file))]).find(([dir, p]) => p.startsWith(dir + sep) && existsSync(p))?.[1]
  if (!path) return false
  serveFile(res, path)
  return true
}
