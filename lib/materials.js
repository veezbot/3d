// VeezBot - veezbot.com
// Visual finish of a body ({ shape, material }, lib/occ.js), read by the viewer's scene (metalness / roughness; the
// PNG renders use the same scene). STL export ignores it.

const MATERIALS = {
  printed: { color: [0x00 / 255, 0xc2 / 255, 0xff / 255], metalness: 0, roughness: 0.75 }, // branding ACCENT, matte PLA
  stainless: { color: [0.74, 0.75, 0.77], metalness: 1, roughness: 0.35 },
  blackOxide: { color: [0.13, 0.13, 0.14], metalness: 0.8, roughness: 0.45 },
  pcb: { color: [0.05, 0.35, 0.18], metalness: 0, roughness: 0.5 },
  whitePlastic: { color: [0.9, 0.9, 0.88], metalness: 0, roughness: 0.6 },
  blackPlastic: { color: [0.1, 0.1, 0.11], metalness: 0, roughness: 0.6 },
  glass: { color: [0.16, 0.12, 0.24], metalness: 0, roughness: 0.05 }, // coated lens
  gold: { color: [0.83, 0.68, 0.25], metalness: 1, roughness: 0.3 },
}

const DEFAULT_MATERIAL = 'printed'

module.exports = { MATERIALS, DEFAULT_MATERIAL }
