// VeezBot - veezbot.com
// The stage's tools, each with its key: actions as buttons over the stage, display settings as switches in its panel.

import type { createViewer } from '#/features/viewer/client/viewer.js'

export type ViewerHandle = ReturnType<typeof createViewer>
export type ViewerState = ReturnType<ViewerHandle['state']>
// The state's switches (not its options lists).
type Switch = { [K in keyof ViewerState]: ViewerState[K] extends boolean ? K : never }[keyof ViewerState]
// The shown model's joints (features/viewer/client/viewer.js onJoints): range null for an endless one (a wheel).
export type JointsState = { list: { name: string; range: [number, number] | null; angle: number }[]; driving: boolean }

type Tool = { key: string; label: string; title: string; run: (v: ViewerHandle) => void }
// dev: only on the dev server (it writes the sources)
export type Action = Tool & { on: Switch | null; dev?: boolean }
// parent: a sub-setting, only meaningful while that one is on
export type Setting = Tool & { on: Switch; parent?: Switch }

const ALL_ACTIONS: Action[] = [
  { key: 'f', label: 'Fit', title: 'Fit view (F)', run: (v) => v.fit(), on: null },
  { key: 'm', label: 'Measure', on: 'measuring', run: (v) => v.toggleMeasure(),
    title: 'Measure (M): click two points, snaps to hole centers and vertices. Esc: cancel, then clear' },
  { key: 'i', label: 'Inspect', on: 'inspecting', run: (v) => v.toggleInspect(),
    title: 'Inspect (I): click points, each marked with its number and the model axes, copies a line naming it (#number, source, point in the model frame, face, hole, dimension) to paste in a request' },
  { key: 'r', label: 'Route', on: 'routing', run: (v) => v.toggleRoute(), dev: true,
    title: "Route wires (R): drag a corner (level; Shift: up and down), double-click a leg to add one, right-click one to take it out, Ctrl Z / Ctrl Y undo / redo. Save (Ctrl S) writes them in the model's .wires.json, the model reloads" },
]
export const ACTIONS = ALL_ACTIONS.filter((a) => !a.dev || import.meta.env.DEV)

export const SETTINGS: Setting[] = [
  { key: 'g', label: 'Grid', title: '1 mm grid on the floor (G)', run: (v) => v.toggleGrid(), on: 'grid' },
  { key: 'w', label: 'Wireframe', title: 'Wireframe (W)', run: (v) => v.toggleWireframe(), on: 'wireframe' },
  { key: 'h', label: 'Hardware', title: 'Held hardware, see-through (H)', run: (v) => v.toggleGhosts(), on: 'ghosts' },
  { key: 'x', label: 'X-ray', title: 'The part see-through (X): its holes and the held hardware through the walls',
    run: (v) => v.toggleXray(), on: 'xray' },
  { key: 'd', label: 'Dimensions', title: 'Dimensions (D): overall size, and the datasheet ones the model declares',
    run: (v) => v.toggleDimensions(), on: 'dimensions' },
  { key: 't', label: 'Through the part', title: 'Dimensions drawn through the part (T), else faint where it hides them',
    run: (v) => v.toggleDimensionsThrough(), on: 'dimensionsThrough', parent: 'dimensions' },
]

export const toolForKey = (key: string): Tool | undefined =>
  [...ACTIONS, ...SETTINGS].find((t) => t.key === key.toLowerCase())
