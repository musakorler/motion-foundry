// Studio-light reflections in view space. No HDRI, network, shadow pass or temporal noise.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const TAU = 2 * Math.PI
const rgb = hex => new THREE.Vector3(...hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255))

const vertexShader = `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorld;
  void main() {
    vec4 eye = modelViewMatrix * vec4(position,1.);
    vNormal = normalMatrix * normal;
    vPosition = -eye.xyz;
    vWorld = (modelMatrix * vec4(position,1.)).xyz;
    gl_Position = projectionMatrix * eye;
  }
`

const fragmentShader = `
  uniform vec3 color;
  uniform vec3 bounce;
  uniform float polish;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorld;

  // The colors supplied to this shader and its output are both display-referred.
  float softbox(vec2 st, vec2 size, float blur) {
    vec2 d = abs(st) - size;
    return 1. - smoothstep(-blur, blur, max(d.x, d.y));
  }
  void main() {
    vec3 n = normalize(vNormal);
    vec3 eye = normalize(vPosition);
    vec3 r = reflect(-eye, n);
    float l = dot(n,normalize(vec3(-.46,.72,.48)));
    float edge = pow(1. - clamp(dot(n,eye), 0., 1.), 3.);
    float horizon = smoothstep(-.35,.12,r.y+.16*r.x);
    float upper = max(0.,n.y);
    float blur = mix(.32,.068,polish);
    float key = softbox(r.xy - vec2(-.38,.62),vec2(.59,.18),blur);
    float side = softbox(r.xy - vec2(.73,.11),vec2(.09,.79),blur);
    float strip = softbox(vec2(r.x+.08*r.y+.90,r.y-.08),vec2(.04,.72),blur);
    float floorStrip = softbox(r.xy - vec2(.0,-.83),vec2(.90,.072),blur);
    float glint = pow(max(0.,dot(r,normalize(vec3(-.35,.56,.74)))),22.);
    float diffuse = .52 + .36*l + .19*upper;
    float ambient = .67 + .33*smoothstep(.12,1.35,length(vWorld));
    float sheen = polish*(.21*horizon-.065+.14*r.x-.05*r.z);
    float cards = key*.32+side*.59+strip*.73+floorStrip*.20;
    vec3 tint = mix(vec3(1.),color,.31*polish);
    vec3 light = color*(diffuse+sheen) + tint*(.36+.55*polish)*cards;
    light += (.10+.6*polish)*glint*vec3(1.,.98,.93);
    light += bounce*(.072+.070*polish)*pow(max(-n.y,0.),2.);
    light += edge*mix(vec3(.14,.16,.18),vec3(.75,.81,.85),polish);
    // Fixed sub-8-bit dither keeps the highlights from banding across large bevels.
    float d = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    gl_FragColor = vec4(light*ambient + (d-.5)*.004,1.);
  }
`

export function finishes(c) {
  const warm = rgb(c.accent)
  const paper = rgb(c.background)
  const white = new THREE.Vector3(1, 1, 1)
  const onLight = paper.dot(new THREE.Vector3(.2126, .7152, .0722)) > .55
  const alloy = onLight ? rgb('#9ba4b0') : new THREE.Vector3(.84,.89,.94)
  const graphite = onLight ? rgb('#252834') : paper.clone().lerp(alloy, .166)
  const finish = (tone, polish) => new THREE.ShaderMaterial({
    uniforms: {
      color: { value: tone }, polish: { value: polish }, bounce: { value: warm }
    },
    vertexShader, fragmentShader
  })
  return {
    alloy: finish(alloy, .82), porcelain: finish(white, .21), dark: finish(graphite, .44),
    satin: finish(alloy.clone().lerp(graphite, .25), .55),
    accent: finish(warm.clone().multiplyScalar(1.16), .28),
    enamel: finish(warm.clone().multiplyScalar(1.4), .66),
    signal: new THREE.MeshBasicMaterial({color: c.accent})
  }
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const piece = new THREE.Mesh(geometry, material)
  parent.add(piece)
  piece.position.set(x, y, z)
  return piece
}

export function assembly(parent) {
  const group = new THREE.Group()
  parent.add(group)
  return group
}

export function plate(width, height, depth, radius) {
  return new RoundedBoxGeometry(width, height, depth, height < .08 ? 1 : 2, radius)
}

// Sweep a beveled rectangle around the Z axis. Separate end caps keep the two
// machined ends flat while interpolating smoothly through the rounded shoulders.
export function band(radius, width, depth, span = TAU, fillet = .018) {
  const coords = [], normals = [], index = []
  const n = Math.max(12, Math.ceil(span * (5 + 18 * Math.sqrt(radius))))
  const edge = Math.min(fillet, width * .47, depth * .47)
  const corners = radius < .18 || edge < .006 ? 1 : (radius < .6 ? 2 : 3)
  const stride = 4 * (corners + 1)
  for (let i = 0; i <= n; i++) {
    const phi = span * i / n
    const u = Math.cos(phi), v = Math.sin(phi)
    for (let j = 0; j < stride; j++) {
      const side = Math.floor(j / (corners + 1))
      const angle = (side + (j % (corners + 1)) / corners) * TAU / 4
      const p = Math.cos(angle), q = Math.sin(angle)
      const radial = radius + (side === 0 || side === 3 ? 1 : -1) * (width / 2 - edge) + edge * p
      const z = (side < 2 ? 1 : -1) * (depth / 2 - edge) + edge * q
      coords.push(radial * u, radial * v, z)
      normals.push(p * u, p * v, q)
      if (i < n) {
        const a = stride * i + j, b = stride * i + (j + 1) % stride
        index.push(a, a + stride, b, a + stride, b + stride, b)
      }
    }
  }
  if (span < TAU) {
    for (const i of [0, n]) {
      const phi = span * i / n
      const face = i ? 1 : -1
      const o = coords.length / 3
      const outward = [-Math.sin(phi) * face, Math.cos(phi) * face, 0]
      coords.push(radius * Math.cos(phi), radius * Math.sin(phi), 0)
      normals.push(...outward)
      for (let j = 0; j < stride; j++) {
        const from = 3 * (i * stride + j)
        coords.push(coords[from], coords[from + 1], coords[from + 2])
        normals.push(...outward)
        const a = o + j + 1, b = o + (j + 1) % stride + 1
        if (i) index.push(o, b, a)
        else index.push(o, a, b)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setIndex(index)
  return g
}
