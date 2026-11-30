// VeezBot - veezbot.com
// Types of scene.js for TypeScript callers (the landing's live robot in ../web, which copies both).

import type * as THREE from 'three'

export interface Joint {
  name: string
  parent: string | null
  /** Degrees from rest, [min, max]; null: endless (a wheel). */
  range: [number, number] | null
  /** The joint it turns with, by the same angle (geared jaws); null: turned on its own. */
  follows: string | null
  origin: [number, number, number]
  axis: [number, number, number]
  inner: THREE.Group
  /** The options it is shown with (all on). */
  options: string[]
  /** The configurations it is declared in (their indexes), null: all. */
  when: number[] | null
  /** Its level in the exploded view. */
  level: number
  /** Turns the joint to `degrees` from rest. */
  set(degrees: number): void
}

export interface ModelData {
  joints: Joint[]
  /** The options its parts may be shown with, in order. */
  options: string[]
  /** Its choices, each value a word of the `with` list (the first the default). */
  choices: { name: string; values: string[] }[]
  /** Its configurations and how much higher each is shown. */
  configs: { config: Record<string, string>; lift: number }[]
  /** The gap of its exploded view, null: none. */
  explode: number | null
  /** The cables across joints: update() before drawing a frame after a turn. */
  stretches: { update(): void }
}

export function createStage(options?: { canvas?: HTMLCanvasElement; transparent?: boolean; capture?: boolean }): {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  dispose(): void
}

/** shown: its `with` list. load: another model's GLB, for the meshes this one references. */
export function loadModel(glb: ArrayBuffer, options?: { wireframe?: boolean; ghosts?: boolean; shown?: string[]; load?: ((id: string) => Promise<ArrayBuffer>) | null }): Promise<THREE.Group & { userData: ModelData }>

/** What a `with` list shows: the configuration's index (-1: no choices), the options on, exploded or not. */
export function shownOf(model: THREE.Object3D, shown: string[]): { config: number; options: string[]; exploded: boolean }

export function inConfig(when: number[] | null | undefined, config: number): boolean

/** Shows the model as its `with` list says, the held hardware with `ghosts`. */
export function showModel(model: THREE.Object3D, shown: { ghosts: boolean; shown: string[] }): void

/** Fills the shown meshes other models' GLBs hold. */
export function loadShown(model: THREE.Object3D): Promise<void>

export function disposeModel(model: THREE.Object3D): void

/** Frames the objects in the three-quarter view; returns the point to orbit around. */
export function fitView(camera: THREE.PerspectiveCamera, objects: THREE.Object3D | THREE.Object3D[], options?: { margin?: number; passes?: number }): THREE.Vector3
