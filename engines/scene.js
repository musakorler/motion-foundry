// Public scene API. Units are pixels, seconds and sRGB hex colors. Capturing a
// frame never advances the simulation. Seeking backwards has the same result.
import * as THREE from 'three'
import { drawType, layout, backdrop } from './visual/type.js'
import { finishes, assembly, TAU } from './visual/studio.js'
import { sculptures } from './visual/sculptures.js'

export { drawType, layout, backdrop }
export { cameraAt } from './visual/camera.js'
export { drawPromo, disposePromo } from './visual/promo-3d.js'

function clock(c, t) {
  const a = c.intensity
  const seed = ((c.seed * 0.618033988749895) % 1) * TAU
  const beats = t / 2
  const u = beats - Math.floor(beats)
  const eased = u * u * (3 - 2 * u)
  const step = Math.floor(beats) + .22 * u + .78 * eased
  const phase = a * (c.motion === 'kinetic' ? 2.65 * step
    : c.motion === 'minimal' ? t * .23 : t * .83)
  return { seed, a, phase, progress: t / c.duration }
}

function lens(camera, mode, { phase: p, a, progress }, radius) {
  let azimuth, elevation, distance = 8.8, fill = .964
  switch (mode) {
    case 'overhead':
      azimuth = .45 + .18 * p
      elevation = 1.46 + .072 * Math.sin(p)
      break
    case 'front':
      azimuth = .105 * Math.sin(p * .61)
      elevation = .067 * Math.sin(p * .59)
      break
    case 'dolly':
      azimuth = .03 + .77 * Math.sin(p * .39)
      elevation = .25 + .21 * Math.sin(p * .53)
      distance = 10.5 - 5.1 * a * Math.sin(progress * Math.PI)
      fill = .935 - .057 * a * Math.cos(progress * TAU)
      break
    default:
      azimuth = Math.PI / 4 + .18 * Math.sin(p * .5)
      elevation = Math.atan(1 / Math.sqrt(2)) + .145 * Math.sin(p * .83)
  }
  camera.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, azimuth)
  camera.lookAt(0, 0, 0)
  camera.fov = 2 * Math.atan(radius / distance / fill) * THREE.MathUtils.RAD2DEG
  camera.updateProjectionMatrix()
}

/**
 * Bind a scene to an HTML canvas. Draw the full scene with draw(seconds).
 * To composite custom text later pass { backgroundOnly: true }.
 * Always dispose the scene when replacing a profile or unmounting.
 */
export function createScene(canvas, config, { backgroundOnly = false } = {}) {
  const c = { ...config }
  const frame = layout(c)
  const { x, y, size } = frame
  canvas.width = c.width
  canvas.height = c.height
  const ctx = canvas.getContext('2d', { alpha: false })
  const surface = document.createElement('canvas')
  const context = surface.getContext('webgl2', {
    alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true
  })
  if (!context) {
    throw new Error('Three.js needs WebGL 2. Enable hardware acceleration or use Chromium with SwiftShader.')
  }
  const renderer = new THREE.WebGLRenderer({ canvas: surface, context, alpha: true, antialias: true })
  const pixels = Math.ceil(size)
  renderer.setSize(pixels, pixels, false)
  renderer.setClearColor(0x000000, 0)
  const world = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(25, 1, .1, 30)
  const materials = finishes(c)
  const subject = sculptures[c.style](assembly(world), materials)
  let disposed = false
  return {
    draw(seconds) {
      if (disposed) throw new Error('This scene has been disposed.')
      if (!Number.isFinite(seconds)) throw new TypeError('Expected a finite time in seconds.')
      if (context.isContextLost()) throw new Error('Lost the WebGL context. Reduce the output dimensions and retry.')
      const t = Math.min(c.duration, Math.max(0, seconds))
      const state = clock(c, t)
      subject.animate(state)
      lens(camera, c.camera, state, subject.radius)
      renderer.render(world, camera)
      ctx.save()
      ctx.resetTransform()
      backdrop(ctx, c, frame)
      ctx.drawImage(surface, Math.round(x - pixels / 2), Math.round(y - pixels / 2))
      if (!backgroundOnly) drawType(ctx, c, t)
      ctx.restore()
    },
    dispose() {
      if (disposed) return
      disposed = true
      const geometry = new Set()
      world.traverse(object => { if (object.geometry) geometry.add(object.geometry) })
      geometry.forEach(g => g.dispose())
      Object.values(materials).forEach(m => m.dispose())
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}

export {footprint,polygon} from '../src/footprint.js';
export {createMassing,exportGLB} from './visual/massing.js';
