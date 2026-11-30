// VeezBot - veezbot.com
// The viewer's address holds all it shows, to share a configuration: `with` (options, choices, exploded), `colors`
// (printed parts: all:ffffff,head-neck:ff8800), `display` (its switches on, only when not the default ones), `joints`
// (pan:30,tilt:-10, the turned ones), `view` (the camera's position and target, x,y,z,x,y,z).

export type ViewerSearch = { with?: string; colors?: string; display?: string; joints?: string; view?: string }
const KEYS = ['with', 'colors', 'display', 'joints', 'view'] as const

export const validateSearch = (search: Record<string, unknown>): ViewerSearch =>
  Object.fromEntries(KEYS.flatMap((k) => (typeof search[k] === 'string' && search[k] ? [[k, search[k]]] : [])))

export const sameSearch = (a: ViewerSearch, b: ViewerSearch) => KEYS.every((k) => (a[k] || undefined) === (b[k] || undefined))

// What a link to another model keeps: what it is shown with and how, not the camera nor the joints (the model's own).
export const sharedSearch = ({ with: w, colors, display }: ViewerSearch): ViewerSearch =>
  validateSearch({ with: w, colors, display })

// `a:1,b:2` <-> { a: '1', b: '2' }
const pairs = (text?: string): Record<string, string> =>
  Object.fromEntries((text ?? '').split(',').filter((p) => p.includes(':')).map((p) => [p.slice(0, p.indexOf(':')), p.slice(p.indexOf(':') + 1)]))
const pairsText = (record: Record<string, string | number>) => Object.entries(record).map(([k, v]) => `${k}:${v}`).join(',') || undefined

// Colors: '#rrggbb' by part name (or `all`), written without the '#'.
export const colorsOf = (text?: string) => Object.fromEntries(Object.entries(pairs(text)).map(([k, v]) => [k, `#${v}`]))
export const colorsText = (colors: Record<string, string>) => pairsText(Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, v.replace('#', '')])))

export const jointsOf = (text?: string) => Object.entries(pairs(text)).map(([name, a]) => [name, Number(a)] as const).filter(([, a]) => Number.isFinite(a))
// The joints turned from rest, endless ones (the wheels) left out.
export const jointsText = (list: { name: string; range: [number, number] | null; angle: number }[]) =>
  pairsText(Object.fromEntries(list.filter((j) => j.range && Math.round(j.angle)).map((j) => [j.name, Math.round(j.angle)])))

export const DISPLAY = { grid: true, wireframe: false, ghosts: true, xray: false, dimensions: true, dimensionsThrough: false }
type Display = typeof DISPLAY
export const displayOf = (text?: string): Display => {
  if (!text) return DISPLAY
  const on = text.split(',')
  return Object.fromEntries(Object.keys(DISPLAY).map((k) => [k, on.includes(k)])) as Display
}
export const displayText = (state: Display) => {
  const keys = Object.keys(DISPLAY) as (keyof Display)[]
  return keys.every((k) => state[k] === DISPLAY[k]) ? undefined : keys.filter((k) => state[k]).join(',')
}

export const viewOf = (text?: string) => {
  const v = (text ?? '').split(',').map(Number)
  return v.length === 6 && v.every(Number.isFinite) ? { position: v.slice(0, 3), target: v.slice(3) } : null
}
export const viewText = ({ position, target }: { position: number[]; target: number[] }) => [...position, ...target].join(',')
