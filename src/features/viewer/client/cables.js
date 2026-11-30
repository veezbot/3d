// VeezBot - veezbot.com
// The model's cables, drawn here from what the GLB's scene extras hold (scripts/models.mjs): its wires and ribbons
// (`wires`: their centerlines, lib/cables.js wire() and ribbon()), and its stretches across joints (`cables`, lib/cables.js
// span()), each along a curve between its two ends, rebuilt when a joint one of its ends moves with turns. A ribbon is
// a flat band, a lead its wires side by side. Plain JS, shared like scene.js. Units: mm.

import * as THREE from 'three'

const SEGMENTS = 40
const RADIAL = 24
// How far each end's direction pulls the curve: a share of how far the other end lies along it (at least MIN_REACH
// mm). The cable leaves each end along it, then bends towards the other; a share of the ends' whole distance made the
// curve overshoot and loop (the ribbon twisting on itself) once the head turned them apart sideways.
const REACH = 0.5
const MIN_REACH = 1.5

const look = ({ color, metalness, roughness }, options = {}) =>
  new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...color, THREE.LinearSRGBColorSpace), metalness, roughness, ...options })

// A Bezier curve through any number of control points (de Casteljau).
class Bezier extends THREE.Curve {
  constructor(points) {
    super()
    this.points = points
  }

  getPoint(t, target = new THREE.Vector3()) {
    const p = this.points.map((v) => v.clone())
    for (let n = p.length - 1; n > 0; n--) for (let i = 0; i < n; i++) p[i].lerp(p[i + 1], t)
    return target.copy(p[0])
  }
}

// The curve from a to b, as long as `length`: each end's direction pulls it out, then its slack bulges it out to the
// ends' bow side (found by halving: the bulge for that length). Already as far apart, it runs straight. The bulge
// sits on control points of their own, past the pulls: the cable still leaves each end along it (a cubic's bulge on
// the pulls bent it right at the end, a kink against the fixed part).
const shaped = ([a, b], length, minReach) => {
  const ahead = (from, to) => Math.max(to.at.clone().sub(from.at).dot(from.out) * REACH, minReach)
  const [pa, pb] = [ahead(a, b), ahead(b, a)]
  const [ba, bb] = [square(a.bow, a.out), square(b.bow, b.out)]
  const [ca, cb] = [a.at.clone().addScaledVector(a.out, pa), b.at.clone().addScaledVector(b.out, pb)]
  const curve = (bulge) => new Bezier([a.at, ca, ca.clone().addScaledVector(ba, bulge), cb.clone().addScaledVector(bb, bulge), cb, b.at])
  if (!length || curve(0).getLength() >= length) return curve(0)
  let [low, high] = [0, 2 * length]
  for (let i = 0; i < 24; i++) {
    const mid = (low + high) / 2
    if (curve(mid).getLength() < length) low = mid
    else high = mid
  }
  return curve(low)
}

// The part of v square to the unit vector t, unit length.
const square = (v, t) => v.clone().addScaledVector(t, -v.dot(t)).normalize()

// Samples of the curve: point, unit tangent, unit across. The across is carried along the curve without turning about
// it (each step turned only as the tangent turns), then the twist left to meet the far end's across is spread evenly:
// lerping the two ends' across collapsed where the curve ran along it (the ribbon crumpled). sided: false (a ribbon)
// meets the far end's across either way round, the shorter twist.
const samples = ([a, b], { sided, flat, length, minReach }) => {
  const curve = shaped([a, b], length, minReach)
  const list = Array.from({ length: SEGMENTS + 1 }, (_, i) => ({ point: curve.getPoint(i / SEGMENTS), tangent: curve.getTangent(i / SEGMENTS) }))
  const turn = new THREE.Quaternion()
  list.forEach((s, i) => {
    s.across = i ? square(list[i - 1].across.clone().applyQuaternion(turn.setFromUnitVectors(list[i - 1].tangent, s.tangent)), s.tangent)
      : square(a.across, s.tangent)
  })
  const last = list[SEGMENTS]
  const target = square(b.across, last.tangent)
  let twist = Math.atan2(last.across.clone().cross(target).dot(last.tangent), last.across.dot(target))
  if (!sided && Math.abs(twist) > Math.PI / 2) twist -= Math.sign(twist) * Math.PI
  list.forEach((s, i) => s.across.applyAxisAngle(s.tangent, (twist * i) / SEGMENTS))
  if (!sided) {
    if (flat) flatBends(list)
    smoothAcross(list)
  }
  return list
}

// Spreads the across' turns along the ribbon (each sample's across averaged with its neighbours', the ends kept): where
// flatBends turned it fast, next to an end, it showed a fold against the fixed part.
const SMOOTHING = 40
const smoothAcross = (list) => {
  const n = list.length - 1
  for (let pass = 0; pass < SMOOTHING; pass++) {
    const next = list.map((s, i) => (!i || i === n ? s.across : s.across.clone().multiplyScalar(2).add(list[i - 1].across).add(list[i + 1].across)))
    list.forEach((s, i) => s.across.copy(square(next[i], s.tangent)))
  }
}

// A ribbon bends only across its flat: where the curve bends, its width turns square to the bend (along the
// binormal), from the ends' across within the first and last quarter. Else, bent within its own plane (the head
// panned sideways from the slot), it spread into a flat disc.
const flatBends = (list) => {
  const n = list.length - 1
  list.forEach((s, i) => {
    if (!i || i === n) return
    const bend = list[i + 1].tangent.clone().sub(list[i - 1].tangent)
    const strength = Math.min(bend.length() * n * 0.5, 1)
    if (strength < 1e-3) return
    const binormal = square(s.tangent.clone().cross(bend), s.tangent)
    if (binormal.dot(s.across) < 0) binormal.negate()
    const share = Math.min(Math.min(i, n - i) / (0.25 * n), 1) * strength
    s.across.lerp(binormal, share)
    s.across.copy(square(s.across, s.tangent))
  })
}

// A ribbon as the fixed parts draw it (lib/cables.js ribbon()): a flat band of its width and thickness, its four
// faces each with their own normals (sharp edges). A bare strip had no edge and read thinner than the fixed ribbon.
const band = (points, width, thickness) => {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  const positions = []
  const indices = []
  corners.forEach((c0, f) => {
    const c1 = corners[(f + 1) % 4]
    const base = positions.length / 3
    points.forEach(({ point, tangent, across }, i) => {
      const normal = tangent.clone().cross(across)
      for (const [a, t] of [c0, c1]) positions.push(...point.clone().addScaledVector(across, (a * width) / 2).addScaledVector(normal, (t * thickness) / 2).toArray())
      const k = base + 2 * i
      if (i) indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
    })
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A round wire along a polyline: a ring of RADIAL vertices at each point, square to the path there, carried along
// without turning about it (parallel transport), its ends left open as the stretches' tubes.
const polylineTube = (points, radius) => {
  const n = points.length
  const tangents = points.map((p, i) => points[Math.min(i + 1, n - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize())
  const pick = Math.abs(tangents[0].z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0)
  let normal = square(pick, tangents[0])
  const turn = new THREE.Quaternion()
  const positions = []
  const normals = []
  const indices = []
  points.forEach((p, i) => {
    if (i) normal = square(normal.clone().applyQuaternion(turn.setFromUnitVectors(tangents[i - 1], tangents[i])), tangents[i])
    const binormal = tangents[i].clone().cross(normal)
    for (let k = 0; k < RADIAL; k++) {
      const a = (2 * Math.PI * k) / RADIAL
      const dir = normal.clone().multiplyScalar(Math.cos(a)).addScaledVector(binormal, Math.sin(a))
      positions.push(...p.clone().addScaledVector(dir, radius).toArray())
      normals.push(...dir.toArray())
      if (i) {
        const [a0, a1, b0, b1] = [(i - 1) * RADIAL + k, (i - 1) * RADIAL + ((k + 1) % RADIAL), i * RADIAL + k, i * RADIAL + ((k + 1) % RADIAL)]
        indices.push(a0, a1, b0, a1, b1, b0)
      }
    }
  })
  // A flat cap at each end, its own ring facing out along the path.
  for (const [i, sign] of [[0, -1], [n - 1, 1]]) {
    const out = tangents[i].clone().multiplyScalar(sign)
    const center = positions.length / 3
    positions.push(...points[i].toArray())
    normals.push(...out.toArray())
    for (let k = 0; k < RADIAL; k++) {
      positions.push(...positions.slice((i * RADIAL + k) * 3, (i * RADIAL + k) * 3 + 3))
      normals.push(...out.toArray())
      const [a, b] = [center + 1 + k, center + 1 + ((k + 1) % RADIAL)]
      indices.push(...(sign > 0 ? [center, a, b] : [center, b, a]))
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  geometry.setIndex(indices)
  return geometry
}

/**
 * The model's wires and ribbons (its userData.wires), added to its group: each a mesh, its joints path in userData as a
 * body's (scene.js rig() moves it with them), userData.drawn set (scene.js leaves its normals as they are), a
 * hand-routable wire's `edit` (route.js).
 * @param {THREE.Object3D} group
 */
export const addWires = (group) => {
  for (const def of group.userData.wires ?? []) {
    const points = []
    for (let i = 0; i < def.points.length; i += 3) points.push(new THREE.Vector3(def.points[i], def.points[i + 1], def.points[i + 2]))
    const ribbon = def.kind === 'ribbon'
    let geometry
    if (ribbon) {
      const across = new THREE.Vector3(...def.across)
      const list = points.map((point, i) => {
        const tangent = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize()
        return { point, tangent, across: square(across, tangent) }
      })
      geometry = band(list, def.width, def.thickness)
    } else geometry = polylineTube(points, def.radius)
    const mesh = new THREE.Mesh(geometry, look(def.material, ribbon ? { side: THREE.DoubleSide } : {}))
    mesh.userData = { drawn: true, cable: def.kind, ...(def.edit && { edit: def.edit }), ...(def.joints && { joints: def.joints }), ...(def.options && { options: def.options }), ...(def.when && { when: def.when }) }
    group.add(mesh)
  }
}

const tube = (points, shift, diameter) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(({ point, across }) => point.clone().addScaledVector(across, shift))),
    SEGMENTS, diameter / 2, RADIAL)

/**
 * The model's stretches, built at rest in its group.
 * @param {THREE.Object3D} group the model (its userData.cables: the GLB's stretches)
 * @param {{ name: string, parent: string | null, inner: THREE.Object3D }[]} joints scene.js rig()'s, by name (a name
 *   declared in some configurations only: the stretches cross joints all of them share)
 * @returns {{ turned(name: string): void, update(): void }} turned: a joint turned (its stretches rebuilt at the next
 *   update); update: before drawing a frame.
 */
export const createCables = (group, joints) => {
  const byName = new Map(joints.map((j) => [j.name, j]))
  // The joints whose turn moves an end riding on `name`: it and its parents.
  const chain = (name) => {
    const names = []
    for (let n = name; n; n = byName.get(n)?.parent) names.push(n)
    return names
  }
  const stretches = (group.userData.cables ?? []).map((def) => {
    const meshes = def.kind === 'ribbon'
      ? [new THREE.Mesh(new THREE.BufferGeometry(), look(def.materials[0], { side: THREE.DoubleSide }))]
      : def.materials.map((m) => new THREE.Mesh(new THREE.BufferGeometry(), look(m)))
    for (const mesh of meshes) {
      mesh.userData.cable = def.name
      if (def.options) mesh.userData.options = def.options
      if (def.when) mesh.userData.when = def.when
      group.add(mesh)
    }
    return { def, meshes, moves: new Set(def.ends.flatMap((e) => chain(e.joint))), dirty: true }
  })

  const inGroup = new THREE.Matrix4()
  const ends = (def) => def.ends.map(({ at, out, across, bow, joint }) => {
    const inner = joint && byName.get(joint)?.inner
    if (inner) inGroup.copy(group.matrixWorld).invert().multiply(inner.matrixWorld)
    else inGroup.identity()
    return { at: new THREE.Vector3(...at).applyMatrix4(inGroup), out: new THREE.Vector3(...out).transformDirection(inGroup),
      across: new THREE.Vector3(...across).transformDirection(inGroup), bow: new THREE.Vector3(...bow).transformDirection(inGroup) }
  })

  const build = ({ def, meshes }) => {
    // A ribbon has no side; a lead's wires keep their order.
    // A ribbon leaves its ends straight for at least half its width: turned on edge in a bend, it stays clear of what
    // its end lies on (the lid).
    const ribbon = def.kind === 'ribbon'
    const points = samples(ends(def), { sided: !ribbon, flat: def.flat !== false, length: def.length, minReach: def.reach ?? (ribbon ? def.width / 2 + 2 : MIN_REACH) })
    const geometries = def.kind === 'ribbon'
      ? [band(points, def.width, def.thickness ?? 0.15)]
      : meshes.map((_, i) => tube(points, (i - (meshes.length - 1) / 2) * def.pitch, def.diameter))
    meshes.forEach((mesh, i) => {
      mesh.geometry.dispose()
      mesh.geometry = geometries[i]
    })
  }

  const update = () => {
    const due = stretches.filter((s) => s.dirty)
    if (!due.length) return
    group.updateMatrixWorld(true)
    for (const s of due) {
      build(s)
      s.dirty = false
    }
  }
  update()
  return {
    turned: (name) => stretches.forEach((s) => { if (s.moves.has(name)) s.dirty = true }),
    update,
  }
}
