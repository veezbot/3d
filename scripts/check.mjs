// VeezBot - veezbot.com
// Repo rules a machine can check, run by the build and `pnpm check`: every source file opens with the VeezBot header.

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { root } from './models.mjs'

const HEADERS = {
  '.js': '// VeezBot - veezbot.com\n',
  '.mjs': '// VeezBot - veezbot.com\n',
  '.ts': '// VeezBot - veezbot.com\n',
  '.tsx': '// VeezBot - veezbot.com\n',
  '.css': '/* VeezBot - veezbot.com */\n',
  '.html': '<!doctype html>\n<!-- VeezBot - veezbot.com -->\n', // the doctype must stay first
}

const GENERATED = ['src/routeTree.gen.ts'] // the router plugin's, rewritten on every dev / build

// Tracked and new (not ignored) files: a file not yet added is checked too.
export const sourceFiles = () => execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\n').filter((f) => Object.keys(HEADERS).some((ext) => f.endsWith(ext)) && !GENERATED.includes(f))

export const checkHeaders = () => sourceFiles().filter((f) => {
  const header = HEADERS[Object.keys(HEADERS).find((ext) => f.endsWith(ext))]
  return !readFileSync(join(root, f), 'utf8').startsWith(header)
})

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const missing = checkHeaders()
  if (missing.length > 0) {
    console.error(`Missing the VeezBot header (${JSON.stringify(HEADERS['.js'].trim())}):\n  ${missing.join('\n  ')}`)
    process.exit(1)
  }
  console.log(`check: ${sourceFiles().length} source files OK`)
}
