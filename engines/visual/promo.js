// Canvas composition. All motion, including individual tracers, is evaluated at the
// requested time. The diagrams illustrate mechanisms, never measured results.
import {cameraAt} from './camera.js'
const tau = Math.PI * 2
const clamp = x => Math.max(0, Math.min(1, x))
const ease = x => 1 - (1 - clamp(x)) ** 3
const fract = x => x - Math.floor(x)
const lerp = (a, b, u) => a + (b - a) * u
const between = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)]
const face = '"Helvetica Neue", Helvetica, Arial, sans-serif'
const segments = new Intl.Segmenter('tr', { granularity: 'grapheme' })

function blend(a, b, f) {
  return '#' + [1, 3, 5].map(i => Math.round(lerp(
    parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), clamp(f)
  )).toString(16).padStart(2, '0')).join('')
}

function path(c, points, fill, stroke, width = 1.6) {
  c.beginPath()
  c.moveTo(...points[0])
  for (let i = 1; i < points.length; i++) c.lineTo(...points[i])
  if (fill) {
    c.closePath()
    c.fillStyle = fill
    c.fill()
  }
  if (stroke) {
    c.lineWidth = width
    c.strokeStyle = stroke
    c.stroke()
  }
}

function disc(c, x, y, r, fill, stroke, width = 1.5) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (fill) { c.fillStyle = fill; c.fill() }
  if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke() }
}

function gradient(c, from, to, colors) {
  const g = c.createLinearGradient(...from, ...to)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}

function type(c, size, weight) {
  c.font = weight + ' ' + size + 'px ' + face
  c.letterSpacing = -(weight >= 600 ? .034 : .007) * size + 'px'
  c.fontKerning = 'normal'
}

// Keep a whole word on one line whenever possible, including long URLs.
// Split a word only if there is no usable break within the available height.
function fit(c, str, w, h, limit, weight = 650, single = false) {
  const text = str.trim()
  if (!text) return { rows: [], height: 0, step: 0 }
  const leading = weight >= 600 ? (/[ĞİÜÖÂÎÛ]/u.test(text) ? 1.2 : 1.11) : 1.26
  const paragraphs = text.split(/\r?\n/).map(line => line.trim().split(/\s+/))
  const measure = value => c.measureText(value).width
  function wrap(size, split) {
    type(c, size, weight)
    if (single) return measure(text) <= w ? [text] : null
    const rows = []
    for (const words of paragraphs) {
      let row = ''
      for (const word of words) {
        const next = row ? row + ' ' + word : word
        if (measure(next) <= w) { row = next; continue }
        if (row) rows.push(row)
        row = word
        if (measure(row) <= w) continue
        if (!split) return null
        row = ''
        for (const { segment } of segments.segment(word)) {
          if (row && measure(row + segment) > w) { rows.push(row); row = '' }
          row += segment
        }
      }
      rows.push(row)
    }
    return rows
  }
  const top = Math.min(limit, h / leading)
  let lo = 0, hi = top, rows
  for (let pass = 0; pass < 2; pass++) {
    if (pass && (single || lo > top * .45)) break
    hi = top
    for (let i = 0; i < 10; i++) {
      const size = i ? (lo + hi) / 2 : top
      const trial = wrap(size, pass)
      if (trial && trial.length * size * leading <= h + .001) {
        rows = trial
        lo = size
        if (!i) break
      } else hi = size
    }
  }
  rows ||= [text]
  return { rows, size: lo, weight, step: lo * leading, height: rows.length * lo * leading, w }
}

function textBlock(c, block, x, y, color, time, amount, align = 'left') {
  if (!block.rows.length) return
  c.save()
  type(c, block.size, block.weight)
  c.textBaseline = 'middle'
  c.textAlign = align
  c.fillStyle = color
  const alpha = c.globalAlpha
  block.rows.forEach((row, i) => {
    const a = ease((time - .23 * i / block.rows.length) / .77)
    c.globalAlpha = alpha * (1 - (1 - a) * amount * .85)
    c.fillText(row, x, y + block.step * (i + .49 + .26 * amount * (1 - a)), block.w)
  })
  c.restore()
}

// A folded screen of ruled surfaces, changing from edge-on ribs to open fins.
function fins(c, { paper, ink, accent, t, entry, strength }) {
  const ribs = 31
  const fold = (1 - entry) * 165 * strength
  function edge(i, bottom) {
    const u = i / ribs
    const a = u * Math.PI * 1.65 + t * .66
    return [90 + 815 * u + (bottom ? -1 : 1) * 63 * Math.sin(a * .72),
      (bottom ? 599 : 236) + 134 * Math.sin(a + (bottom ? 1.23 : 0)) +
      (1 - u) * (bottom ? -fold : fold)]
  }
  for (let i = ribs - 1; i >= 0; i--) {
    const a = edge(i, false), b = edge(i, true)
    const d = edge(i + .91, false), e = edge(i + .91, true)
    const s = .5 + .5 * Math.cos(6.4 * i / ribs - t * .83)
    const tone = blend(ink, accent, s)
    path(c, [a, d, e, b], gradient(c, a, b, [tone, blend(tone, paper, .53), tone]), ink, 1.1)
    path(c, [a, b], null, blend(tone, paper, .78), 2.2)
  }
}

// Isometric coordinates. A slab's corners wind from rear to right to front to left.
const iso = (x, y, z) => [500 + x - y, 607 + (x + y) * .43 - z]
function slab(c, rect, height, colors, outline, edge = 1.6) {
  const [x, y, w, h, z] = rect
  const level = d => [iso(x, y, d), iso(x + w, y, d), iso(x + w, y + h, d), iso(x, y + h, d)]
  const base = level(z), top = level(z + height)
  for (const i of [1, 2])
    path(c, [base[i], base[i + 1], top[i + 1], top[i]], colors[i], outline, edge)
  path(c, top, colors[0], outline, edge)
  return top
}

function grid(c, a, b, d, e, n, color, width = 1) {
  for (let i = 1; i < n; i++) path(c, [between(a, b, i / n), between(d, e, i / n)], null, color, width)
}

function wind(c, s) {
  const { ink, paper, accent, t, entry, strength, seed } = s
  const faint = blend(paper, ink, .19), thin = blend(paper, ink, .57)
  const blue = blend('#409dd4', accent, .15), warm = blend('#ffae59', accent, .16)
  const plinth = slab(c, [-225, -206, 450, 412, -12], 12,
    [blend(paper, ink, .035), faint, paper], faint)
  grid(c, plinth[0], plinth[1], plinth[3], plinth[2], 11, faint)
  grid(c, plinth[0], plinth[3], plinth[1], plinth[2], 10, faint)
  const low = [[-131, -104], [140, -104], [140, 104], [-131, 104]]
  const high = low
  const height = 460 - 115 * strength * (1 - entry)
  const base = low.map(([x, y]) => iso(x, y, 0))
  const roof = high.map(([x, y]) => iso(x, y, height))
  function traces(front) {
    c.save()
    for (let i = 0; i < 19; i++) {
      const u = i / 18
      const offset = Math.sin(seed + i * 5.89)
      const phase = fract(.29 * t + .409 * i + seed)
      const y = 108 + u * 518
      // Back paths disappear behind the envelope. Front paths accelerate
      // around the near corner and relax into a wake downstream.
      const sample = x => {
        const dist = (x - 495) / 225
        const wrap = Math.exp(-dist * dist * 1.55)
        const wake = clamp((x - 650) / 250)
        return [x, y + wrap * (front ? 115 - 40 * u : -68 + 19 * u) +
          7 * Math.sin(x * .012 - t + offset) +
          wake * 29 * Math.sin(x * .024 - 2.7 * t + u * 11)]
      }
      const a = front ? blend(blue, ink, .42) : blend(blue, ink, .13)
      const pts = Array.from({ length: 76 }, (_, j) => sample(5 + j * 13.2))
      c.globalAlpha = front ? .73 : .55
      path(c, pts, null, gradient(c, [5, 0], [995, 0], [a+'00', a, a, a, a+'00']), i % 3 ? 2.1 : 3.2)
      const x = 1000 * phase
      c.globalAlpha = clamp(Math.min(phase, 1 - phase) * 9)
      const stroke = front ? blend(accent, ink, .39) : thin
      path(c, Array.from({ length: 9 }, (_, j) => sample(x - (8 - j) * 5)), null, stroke, 3.6)
      disc(c, ...sample(x), 4.5, front ? accent : blue, stroke, 1.4)
    }
    c.restore()
  }
  traces(false)
  for (const i of [2, 1]) {
    const a = base[i], b = base[i+1], d = roof[i], e = roof[i+1]
    const fill = i === 2 ? [blend(warm, paper, .55), warm, blend('#ed7044', warm, .2)]
      : [blend(blue, ink, .3), blue, blend(blue, paper, .5)]
    path(c, [a, b, e, d], gradient(c, a, e, fill), ink, 3)
    grid(c, a, b, d, e, 8, ink+'9e', 1.65)
    grid(c, a, d, b, e, 16, ink+'94', 1.4)
    const sheen = .45 + .3 * Math.sin(t * .92)
    path(c, [between(a,b,sheen), between(d,e,sheen), between(d,e,sheen+.18), between(a,b,sheen+.06)], '#ffffff23')
  }
  path(c, roof, paper, ink, 3)
  const center = between(roof[0], roof[2], .5)
  path(c, roof.map(p => between(center, p, .84)), faint, thin)
  slab(c, [-63,-44,129,89,height], 17, [paper, faint, paper], thin)
  traces(true)
}

function sunPath(c, { paper, ink, accent, t, progress, strength }) {
  const thin = blend(paper, ink, .6)
  const gold = blend('#ffc447', accent, .18)
  const angle = .48 + (progress - .5) * strength * .72
  const sun = [503 + 426 * Math.sin(angle), 459 - 407 * Math.cos(angle)]
  c.save()
  c.setLineDash([2, 9])
  c.beginPath()
  c.ellipse(503,459,426,407,0,-2.87,-.23)
  c.lineWidth = 2.2
  c.strokeStyle = thin
  c.stroke()
  c.restore()
  const halo = c.createRadialGradient(...sun, 0, ...sun, 108)
  halo.addColorStop(0, gold+'99')
  halo.addColorStop(1, gold+'00')
  disc(c, ...sun, 108, halo)
  disc(c, ...sun, 27, gold, thin)
  for (let i = 0; i < 12; i++) {
    const a = i * tau / 12 + t * .07
    const point = r => [sun[0] + Math.cos(a) * r, sun[1] + Math.sin(a) * r]
    path(c, [point(37), point(47)], null, gold, 3.5)
  }
  return { angle, gold }
}

function daylight(c, s) {
  const { paper, ink, accent, strength, entry } = s
  const faint = blend(paper, ink, .21), thin = blend(paper, ink, .6)
  const { angle, gold } = sunPath(c,s)
  const floor = slab(c, [-244,-193,488,386,-20], 20, [paper,faint,paper], thin, 2)
  const h = 243 - 75 * strength * (1-entry)
  const [back, right, front, left] = floor
  const top = floor.map(([x,y]) => [x,y-h])
  const depth = .105 + angle * 1.22
  path(c, floor, gradient(c, iso(0,-193,0), iso(0,193,0),
    [blend('#6e8494',paper,.52), blend('#758d9b',paper,.28)]))
  grid(c, back, right, left, front, 16, ink+'2c')
  grid(c, back, left, right, front, 12, ink+'2c')
  // The window bay projects onto the floor plane. Its mullion shadows move
  // together as the sun crosses the top arc.
  c.save()
  path(c, floor, null, thin)
  c.closePath()
  c.clip()
  const ray = (x,k) => iso(x - (angle-.22) * 163 * k, -193 + 386 * depth * k, 0)
  const sunshine = gradient(c,ray(0,0),ray(0,1),[blend(gold,paper,.36),blend(gold,paper,.64)])
  for (let i = 0; i < 6; i++) {
    const x = -244 + i * 488 / 6, y = x + 76
    for (const [a,b] of [[.065,.485],[.515,1]])
      path(c,[ray(x,a),ray(y,a),ray(y,b),ray(x,b)],sunshine)
  }
  c.restore()
  path(c, [back,left,top[3],top[0]], blend(paper,ink,.09), ink, 3)
  const glass = gradient(c, top[0], right, [blend('#97c7da',paper,.38),paper,blend('#8bc3d9',paper,.36)])
  path(c, [back,right,top[1],top[0]], glass, ink, 3)
  grid(c, back, right, top[0], top[1], 6, thin, 6)
  grid(c, back, top[0], right, top[1], 2, thin, 3.8)
  for (let i=0; i<=6; i++) {
    const x = 5 + i*29
    path(c, [iso(-243,x,58),iso(-243,x,h-25)], null, thin, 2)
  }
  slab(c, [-248,-202,496,18,h], 10, [paper,faint,paper], ink)
  slab(c, [-248,-184,17,385,h], 10, [paper,faint,paper], ink)
  // Work surfaces and chairs give the cutaway a sense of scale.
  const table = (x,y) => {
    const legs = [[0,0],[113,0],[113,54],[0,54]]
    path(c, legs.map(([a,b]) => iso(x+a-angle*30,y+b+31,0)), ink+'20')
    for (const [a,b] of legs)
      path(c, [iso(x+a,y+b,0),iso(x+a,y+b,59)], null, thin, 4)
    slab(c, [x-5,y-4,123,62,56], 7, [paper,faint,paper], thin, 2)
    slab(c, [x+35,y+8,44,28,63], 2, [faint,thin,faint], thin)
    path(c,[iso(x+35,y+8,65),iso(x+79,y+8,65),iso(x+79,y+4,92),iso(x+35,y+4,92)],
      blend('#62a1b3',paper,.25),thin,2)
    slab(c,[x+86,y+8,22,28,63],2,[blend(gold,paper,.38),thin,faint],thin)
    slab(c, [x+31,y+80,49,36,33], 6, [paper,faint,faint], thin)
    slab(c, [x+31,y+111,49,5,39], 38, [paper,faint,paper], thin)
    path(c,[iso(x+55,y+98,0),iso(x+55,y+98,33)],null,thin,5)
  }
  table(-128,-29)
  table(41,-29)
  const plant = iso(-184,121,52)
  slab(c, [-208,97,48,48,0], 52, [faint,faint,paper], thin)
  for (let i=0;i<8;i++) {
    const phi = i*2.4
    const x = plant[0] + Math.cos(phi)*34, y = plant[1] - 47 - Math.sin(phi)*32
    path(c,[plant,[x-6,y+16],[x,y],[x+6,y+13]],blend('#60a889',accent,i*.07),thin,1)
  }
}

// Plan view: divert parallel paths around a central obstruction. Interpolate
// the near bank continuously so that tracers stay on their own streamline.
function flow(c, s) {
  const { paper, ink, accent, t, seed, strength } = s
  const a = .25 * Math.sin(t * .81) * strength
  const radius = 147
  const blue = blend('#46a7ce', accent, .32)
  c.save()
  c.translate(500, 425)
  c.rotate(a)
  for (let i = -19; i <= 19; i++) {
    if (i === 0) continue
    const y = i * 17
    const shift = Math.sign(i) * (Math.sqrt(y * y + (radius + 6) ** 2) - Math.abs(y))
    const section = u => {
      const x = (u - .5) * 922
      const dist = Math.max(0, x - 122) / 390
      return [x, y + shift * Math.exp(-x * x / 54800) +
        40 * dist * Math.sin(x / 39 - 3 * t + .05 * y) * Math.exp(-y*y/23000)]
    }
    const tone = blend(accent, blue, Math.abs(i) / 14)
    const line = blend(tone, ink, .18)
    path(c, Array.from({ length: 79 }, (_, j) => section(j / 78)), null,
      gradient(c, [-461,0], [461,0], [line+'00',line+'88',line,line+'80',line+'00']), 2.2)
    for (let j=0;j<2;j++) {
      const base = fract(t * (.29 + .1 * Math.cos(y * .006)) + seed + i *.618 + j * .5)
      const u = base - .042 * Math.sin(tau * base)
      c.globalAlpha = clamp(Math.min(u, 1-u)*14)
      const tail = Math.min(u, .048 + .032 * Math.exp(-Math.pow((u-.5)*6,2)))
      const trace = Array.from({length:10}, (_, k) => section(u - tail * (1-k/9)))
      path(c, trace, null, gradient(c,trace[0],trace[9],[line+'00',line]), 4.2)
      disc(c, ...trace[9], 3.5, ink)
      c.globalAlpha = 1
    }
  }
  c.rotate(-a)
  disc(c, 0,0,radius,paper,ink,3)
  disc(c, 0,0,radius-15,blend(paper,ink,.07),ink+'77')
  for(let i=0;i<32;i++) {
    const angle = i*tau/32
    const xy = r => [Math.cos(angle)*r, Math.sin(angle)*r]
    path(c,[xy(114),xy(131)],null,ink+'7d',1.4)
  }
  const arrow = (x,y) => [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]
  path(c,[arrow(-68,0),arrow(65,0)],null,ink,8)
  path(c,[arrow(22,-42),arrow(65,0),arrow(22,42)],null,ink,8)
  c.restore()
}

function bars(c, s, rows, locale) {
  if (!rows?.length) return fins(c, s)
  const { paper, ink, accent, entry, strength, t } = s
  const format = new Intl.NumberFormat(locale, { maximumSignificantDigits: 21 })
  const values = rows.map(row => row.value)
  // Scale first so finite but extreme opposite values don't overflow the span.
  const divisor = Math.max(...values.map(Math.abs)) || 1
  const lo = Math.min(0, ...values) / divisor, hi = Math.max(0, ...values) / divisor
  const x = n => 50 + 900 * (n / divisor - lo) / (hi - lo || 1)
  const baseline = x(0)
  const step = Math.min(208, 750 / rows.length), top = 425 - step * rows.length * .5
  rows.forEach(({ label, value }, i) => {
    const y = top + i * step
    const name = fit(c, label, 570, step * .42, 42, 500)
    const number = fit(c, format.format(value), 288, step * .42, 51, 650, true)
    textBlock(c, name, 50, y+step*.45-name.height, ink, 1, 0)
    textBlock(c, number, 950, y+step*.45-number.height, ink, 1, 0, 'right')
    const amount = 1 - strength * (1 - ease((entry-i*.24/rows.length)/.76))
    const end = lerp(baseline, x(value), amount)
    const bar = y + step * .56
    c.fillStyle = blend(paper, ink, .09)
    c.fillRect(50,bar,900,step*.16)
    const color = value < 0 ? ink : accent
    const middle = blend(color, ink, .2 + .14 * Math.sin(t + i))
    if (value !== 0 && end !== baseline) {
      c.fillStyle = gradient(c, [baseline,bar], [end,bar], [middle,color])
      c.fillRect(baseline,bar,end-baseline,step*.16)
    }
    path(c,[[baseline,bar-4],[baseline,bar+step*.16+4]],null,ink,2)
  })
}

// Footage is already painted by the caller. Only shade the text area, leaving
// the optical centre and the rest of the moving frame untouched.
function caption(c, s, scene, w, h) {
  const { entry, strength, accent } = s
  const u = Math.min(w,h), wide = w/h >= 1.28
  const x = w * .066, measure = w * (wide ? .61 : .865)
  const head = fit(c, scene.headline, measure, h*.164, u*(wide ? .075 : .081))
  const body = fit(c, scene.detail, measure*.97, h*.105, u*.039, 400)
  if (!head.height && !body.height) return
  const end = h - u * .115, base = end - body.height
  const y = base - head.height - (head.height && body.height ? u*.022 : 0)
  const top = y-u*.036
  c.fillStyle = gradient(c,[0,top-u*.19],[0,end],['#06090d00','#06090d9f','#06090dde'])
  c.fillRect(0,top-u*.19,w,h-top+u*.19)
  c.fillStyle = accent
  c.fillRect(x,top,u*(.054+.049*entry),u*.006)
  textBlock(c,head,x,y,'#ffffff',entry,strength*.66)
  textBlock(c,body,x,base,'#f3f5f7',entry,strength*.73)
}

function close(c,s,w,h) {
  const {ink,accent,t} = s
  const u = Math.min(w,h)
  for (const side of [-1,1]) {
    for (let i=0;i<22;i++) {
      const a = i/21
      const line = Array.from({length:91},(_,j)=>{
        const x = j/90
        const y = h*.008 + u*(.037 + .073*Math.sin(x*4.5 + a*.85 + t*.55 + side) + a*.082)
        return [w*x, side===1 ? y : h-y]
      })
      path(c,line,null,blend(accent,ink,a*.65)+(i%5===0?'a0':'59'),u*(i%5 === 0 ? .0026 : .0013))
    }
  }
}

function lettering(c,p,scene,s,wide) {
  const {width:w,height:h,brand} = p
  const {strength,entry,ink,accent,paper} = s
  const u = Math.min(w,h), isEnd = scene.kind === 'close', isTitle = scene.kind === 'type'
  const x = isEnd ? w*.5 : w*.064
  const measure = isEnd ? w*.83 : wide ? w*.397 : w*.87
  const align = isEnd ? 'center' : 'left'
  const headline = scene.headline || (isEnd ? p.endcard || brand : isTitle ? p.title : '')
  const detail = scene.detail
  const short = !wide && h < 1.2*w
  const heading = fit(c,headline,measure,
    h * (isEnd ? .22 : wide ? (detail ? .39 : .51) : short ? .152 : .18),
    u * (isEnd ? .132 : isTitle ? .126 : .104))
  const fine = fit(c,detail,measure*.99,
    h * (isEnd ? .115 : wide ? .162 : short ? .08 : .096),
    u * (wide ? .042 : .046),400)
  const gap = heading.height && fine.height ? u*(wide ? .039 : .024) : 0
  const center = isEnd ? .527 : wide ? .515 : short ? .244 : .229
  const top = Math.max(h*.064 + u*.06, center*h - .5*(heading.height + fine.height + gap))
  if (brand && brand !== headline) {
    const mark = fit(c,brand,measure*.88,.045*u,.037*u,650,true)
    const y = isEnd ? top - u*.059 - mark.height*.5 : h*.064
    textBlock(c,mark,x,y-mark.height*.5,ink,1,0,align)
  }
  if (!isEnd) {
    const y = top - u*(wide ? .042 : .022)
    c.fillStyle = accent
    const length = u*(.055 + .073*entry)
    c.fillRect(x,y,length,u*.008)
    // Label matched views without changing the script or authored single shots.
    const base = scene.kind.replace(/3d$/, '')
    const spatial = base !== scene.kind
    const other = spatial ? base : base+'3d'
    if ((base === 'wind' || base === 'daylight') &&
        !/\b[23][bd]\b/i.test(headline+' '+detail) &&
        p.promo.scenes.some(shot => shot.kind === other && shot.headline === headline)) {
      const label = (spatial ? '3' : '2') + (p.promo.language === 'tr' ? 'B' : 'D')
      const mark = fit(c,label,u*.1,u*.043,u*.037,700)
      textBlock(c,mark,x+length+u*.02,y+u*.004-mark.height*.5,ink,1,0,'left')
    }
  }
  textBlock(c,heading,x,top,ink,entry,strength*.8,align)
  textBlock(c,fine,x,top+heading.height+gap,blend(ink,paper,.14),entry-.056,strength,align)
}

export function drawPromo(ctx, p, time, spatial) {
  const { width:w, height:h, promo } = p
  // GSAP can round seconds to six decimals. Compare frame numbers at
  // fractional cuts just as the Studio playhead does, including after a seek.
  const frame = Math.floor(time*p.fps + .0001)
  const scene = promo.scenes.find(s => frame < Math.round(s.end*p.fps)) || promo.scenes.at(-1)
  const duration = scene.end - scene.start
  const progress = clamp((time-scene.start)/duration)
  const speed = p.motion === 'kinetic' ? 1.36 : p.motion === 'minimal' ? .45 : 1
  const strength = p.intensity * Math.min(1,speed)
  const seed = fract(p.seed * .61803398875)
  const entry = ease(progress*duration/Math.min(.83/speed,duration*.42))
  const s = {ink:p.ink, paper:p.background, accent:p.accent, seed, strength, entry, progress,
    t:time * speed * p.intensity + seed * tau}
  ctx.save()
  try {
    ctx.resetTransform()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.setLineDash([])
    if (scene.kind === 'footage') return caption(ctx,s,scene,w,h)
    ctx.fillStyle = s.paper
    ctx.fillRect(0,0,w,h)
    const wide = w/h >= 1.28
    if (scene.kind === 'close') close(ctx,s,w,h)
    else {
      const scale = wide ? Math.min(w*.512/1000,h*.91/850) : Math.min(w*.978/1000,h*.535/850)
      const x = wide ? w*.731 : w*.5, y = h*(wide ? .5 : .697)
      ctx.save()
      try {
        ctx.translate(x,y)
        ctx.scale(scale,scale)
        ctx.translate(-500,-425)
        const wash = ctx.createRadialGradient(500,425,0,500,425,480)
        wash.addColorStop(0,s.accent+'20')
        wash.addColorStop(1,s.accent+'00')
        disc(ctx,500,425,480,wash)
        const view = cameraAt(scene,frame,p.fps)
        if (scene.kind === 'wind3d' || scene.kind === 'daylight3d') {
          if (!spatial) throw Error('3D scenes require the Three.js promo renderer.')
          if (scene.kind === 'daylight3d') s.sun = sunPath(ctx,s).angle
          s.view = view
          s.environment = scene.environment
          spatial(ctx,scene.kind,s,scale)
        } else {
          if (view) {
            // Keep enlarged vectors inside the illustration, away from copy.
            ctx.beginPath()
            ctx.rect(0,0,1000,850)
            ctx.clip()
            ctx.translate(500-1000*view.x,425-850*view.y)
            ctx.scale(view.zoom,view.zoom)
            ctx.translate(-500,-425)
          }
          if (scene.kind === 'wind') wind(ctx,s)
          else if (scene.kind === 'daylight') daylight(ctx,s)
          else if (scene.kind === 'flow') flow(ctx,s)
          else if (scene.kind === 'bars') bars(ctx,s,scene.values,promo.language==='tr'?'tr-TR':'en-US')
          else fins(ctx,s)
        }
      } finally { ctx.restore() }
    }
    lettering(ctx,p,scene,s,wide)
  } finally {
    ctx.restore()
  }
}
