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
  darkGreyPlastic: { color: [0.3, 0.3, 0.32], metalness: 0, roughness: 0.55 }, // mecanum wheel hub
  rubber: { color: [0.12, 0.12, 0.13], metalness: 0, roughness: 0.9 }, // mecanum wheel rollers
  glass: { color: [0.16, 0.12, 0.24], metalness: 0, roughness: 0.05 }, // coated lens
  diffuser: { color: [0.9, 0.9, 0.87], metalness: 0, roughness: 0.04 }, // an IR LED board's window: glossy milky white
  cell: { color: [0.08, 0.32, 0.62], metalness: 0, roughness: 0.4 }, // 18650 shrink wrap
  ldr: { color: [0.78, 0.3, 0.16], metalness: 0, roughness: 0.08 }, // photoresistor's cell, its track under glossy epoxy
  gold: { color: [0.83, 0.68, 0.25], metalness: 1, roughness: 0.3 },
  // Wire insulation (lib/cables.js): servo leads brown / red / orange, jumper wires by use.
  wireBlack: { color: [0.08, 0.08, 0.09], metalness: 0, roughness: 0.55 },
  wireRed: { color: [0.75, 0.1, 0.08], metalness: 0, roughness: 0.55 },
  wireBrown: { color: [0.36, 0.2, 0.1], metalness: 0, roughness: 0.55 },
  wireOrange: { color: [0.95, 0.5, 0.08], metalness: 0, roughness: 0.55 },
  wireYellow: { color: [0.95, 0.8, 0.12], metalness: 0, roughness: 0.55 },
  wireGreen: { color: [0.12, 0.6, 0.22], metalness: 0, roughness: 0.55 },
  wireBlue: { color: [0.1, 0.3, 0.85], metalness: 0, roughness: 0.55 },
  wireWhite: { color: [0.92, 0.92, 0.9], metalness: 0, roughness: 0.55 },
  terminalGreen: { color: [0.12, 0.55, 0.25], metalness: 0, roughness: 0.5 }, // screw terminal blocks
  ribbon: { color: [0.85, 0.84, 0.8], metalness: 0, roughness: 0.7 }, // camera flat cable
  stiffener: { color: [0.12, 0.35, 0.75], metalness: 0, roughness: 0.6 }, // a flat cable's stiff end, in its connector
}

const DEFAULT_MATERIAL = 'printed'

module.exports = { MATERIALS, DEFAULT_MATERIAL }
