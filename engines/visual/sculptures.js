// All positions below are absolute functions of the seek clock. Geometry and
// materials are shared between repeated parts, and never allocated per frame.
import * as THREE from 'three'
import { band, mesh, assembly, plate, TAU } from './studio.js'

const { sin, cos, PI } = Math

function orbit(root, m) {
  const rotor = assembly(root)
  const crown = assembly(rotor)
  const dial = assembly(root)
  const bezel = assembly(root)
  const core = assembly(root)
  const arc = band(1.225, .128, .19, PI - .265)
  const track = band(1.289, .007, .018, PI - .265)
  const pipe = band(1.224, .018, .017, PI - .265)
  for (const a of [0, PI]) {
    mesh(crown, arc, m.alloy).rotation.z = a
    mesh(crown, track, m.dark).rotation.z = a
    mesh(crown, pipe, m.porcelain, 0, 0, .095).rotation.z = a
  }
  mesh(crown, band(1.225, .048, .058), m.dark)
  const stop = new THREE.SphereGeometry(.080, 20, 12)
  for (let i = 0; i < 2; i++) {
    const angle = PI * i - .1325
    mesh(crown, stop, m.enamel, 1.225 * cos(angle), 1.225 * sin(angle))
  }
  const notch = new THREE.BoxGeometry(.053, .017, .006)
  for (let i = 0; i < 80; i++) {
    const a = i * TAU / 80 + .024
    if ((a % PI) > PI - .278) continue
    mesh(crown, notch, i % 5 ? m.dark : m.accent, 1.188 * cos(a), 1.188 * sin(a), .094)
      .rotation.z = a
  }
  mesh(dial, band(.949, .149, .273), m.accent)
  mesh(dial, band(1.024, .008, .026), m.dark)
  mesh(dial, band(.945, .03, .009), m.signal, 0, 0, .137)
  mesh(dial, band(.945, .03, .009), m.signal, 0, 0, -.137)
  mesh(dial, band(.871, .024, .147), m.dark)
  mesh(bezel, band(.677, .135, .162), m.dark)
  for (const face of [-1, 1]) {
    mesh(bezel, band(.674, .026, .026), m.alloy, 0, 0, .079 * face)
  }
  mesh(bezel, band(.744, .015, .038), m.satin)
  mesh(core, new THREE.SphereGeometry(.457, 80, 56), m.enamel)
  mesh(core, band(.457, .008, .018), m.dark)
  mesh(core, band(.452, .008, .008), m.signal, 0, 0, .066)

  return {
    radius: 1.371,
    animate({ phase: p, seed }) {
      rotor.rotation.set(-.36 + .57 * sin(p), .20 + .42 * cos(p * .62 + seed), .18)
      crown.rotation.z = seed + p * .82
      dial.rotation.set(-1.22 + .89 * sin(p * .9 + .15), -.31 + p * .62, -.64 + p)
      bezel.rotation.set(.41 + p * 1.04, 1.14 - .86 * sin(p * .97), p * .21)
      core.rotation.set(-.51 + .78 * cos(p), 1.01 + sin(p * 1.27), 0)
    }
  }
}

// A set of machined shells. The guide pins remain concentric with all five
// clearance holes even as the assembly extends and compresses.
function stack(root, m) {
  const shell = new THREE.Shape()
  const h = .862, r = .145
  shell.moveTo(-h + r, -h)
  shell.lineTo(h - r, -h)
  shell.quadraticCurveTo(h, -h, h, -h + r)
  shell.lineTo(h, h - r)
  shell.quadraticCurveTo(h, h, h - r, h)
  shell.lineTo(-h + r, h)
  shell.quadraticCurveTo(-h, h, -h, h - r)
  shell.lineTo(-h, -h + r)
  shell.quadraticCurveTo(-h, -h, -h + r, -h)
  const holes = [[0, 0, .362]]
  for (const x of [-.676, .676]) {
    for (const z of [-.676, .676]) holes.push([x, z, .069])
  }
  for (const [x, z, radius] of holes) {
    const cut = new THREE.Path()
    cut.absarc(x, z, radius, 0, TAU, true)
    shell.holes.push(cut)
  }
  const wafer = new THREE.ExtrudeGeometry(shell, {
    depth: .083, bevelThickness: .018, bevelSize: .018, bevelSegments: 2, curveSegments: 16
  })
  wafer.translate(0, 0, -.0415)
  const parts = []
  const lip = band(.410, .043, .022)
  const bushing = band(.093, .041, .104)
  const trim = plate(1.23, .028, .011, .004)
  for (const [i, color] of [m.dark, m.alloy, m.accent, m.dark, m.porcelain].entries()) {
    const group = assembly(root)
    parts.push(group)
    mesh(group, wafer, color).rotation.x = -PI / 2
    mesh(group, lip, i === 4 ? m.dark : m.satin, 0, .061, 0).rotation.x = -PI / 2
    for (const [x, z] of holes.slice(1)) {
      mesh(group, bushing, i === 4 ? m.dark : m.satin, x, .027, z).rotation.x = -PI / 2
    }
    mesh(group, trim, i % 2 ? m.accent : m.alloy, 0, 0, h + .018)
  }
  const pins = assembly(root)
  const guide = new THREE.CylinderGeometry(.041, .041, 1, 24)
  for (const [x, z] of holes.slice(1)) mesh(pins, guide, m.alloy, x, 0, z)
  const piston = assembly(root)
  const axle = new THREE.CylinderGeometry(.266, .266, 1, 56)
  mesh(piston, axle, m.satin)
  const cap = assembly(parts[4])
  mesh(cap, new THREE.CylinderGeometry(.269, .269, .095, 80), m.accent, 0, .081, 0)
  mesh(cap, band(.207, .012, .020), m.dark, 0, .122, 0).rotation.x = PI / 2
  mesh(cap, band(.454, .021, .009, TAU * .65), m.accent, 0, .064, 0)
    .rotation.x = -PI / 2
  const tick = new THREE.BoxGeometry(.082, .012, .017)
  for (let i = 0; i < 32; i++) {
    const a = i * TAU / 32
    mesh(cap, tick, m.dark, cos(a) * .528, .062, sin(a) * .528).rotation.y = -a
  }
  return {
    radius: 1.622,
    animate({ phase: p, a, seed }) {
      const gap = .285 + .137 * a * sin(p * 1.44 + .58)
      parts.forEach((part, i) => { part.position.y = gap * (i - 2) })
      pins.scale.y = 4 * gap + .28
      piston.scale.y = 4 * gap + .108
      root.rotation.set(.183 + .13 * sin(p), -.24 - p * .19 + seed * .05, -.09)
      cap.rotation.y = p * 1.27
    }
  }
}

function wave(root, m) {
  const blade = plate(.047, 1.511, .52, .022)
  const edge = plate(.049, .051, .506, .019)
  const comb = []
  const count = 37
  for (let i = 0; i < count; i++) {
    const j = i / (count - 1)
    const part = assembly(root)
    part.position.x = 2.52 * (j - .5)
    const strike = i >= 13 && i < 22
    mesh(part, blade, strike ? m.accent : (i === 0 || i === count - 1) ? m.dark : m.alloy)
    for (const sign of [1, -1]) {
      mesh(part, edge, strike ? m.enamel : m.satin, 0, sign * .762, 0)
    }
    comb.push(part)
  }
  return {
    radius: 1.746,
    animate({ phase: p, seed }) {
      for (let i = 0; i < count; i++) {
        const j = i / (count - 1)
        const wave = j * TAU * 1.1 - p * 1.3 + seed * .22
        const blade = comb[i]
        blade.position.y = .32 * sin(wave)
        blade.position.z = .18 * cos(wave)
        blade.rotation.x = .4 + 1.44 * cos(wave * .81)
        blade.scale.y = .90 + .10 * sin(j * PI)
      }
      root.rotation.set(.045 + .12 * sin(p * .63), -.11 + .18 * sin(p), .206 + .15 * cos(p))
    }
  }
}

export const sculptures = { orbit, stack, wave }
