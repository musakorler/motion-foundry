// This layer is also composited over frames produced by the Blender adapter.
export function layout({ width: w, height: h }) {
  const wide = w / h >= 1.14
  const unit = Math.min(w, h)
  return wide ? {
    x: .71 * w, y: .51 * h, size: Math.min(.48 * w, .86 * h),
    left: .074 * w, measure: .368 * w, axis: .543 * h,
    cap: Math.min(.37 * h, .23 * w), unit, wide
  } : {
    x: .50 * w, y: .68 * h, size: Math.min(.86 * w, .56 * h),
    left: .084 * w, measure: .832 * w, axis: .257 * h,
    cap: .179 * h, unit, wide
  }
}

const family = '"Helvetica Neue", Helvetica, Arial, sans-serif'
const smooth = (u) => (u = Math.min(1, Math.max(0, u))) * u * (3 - 2 * u)
const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

function font(ctx, size, weight, tracking) {
  ctx.font = weight + ' ' + size + 'px ' + family
  ctx.letterSpacing = (size * tracking) + 'px'
  ctx.fontKerning = 'normal'
}

// A run of long URLs or unspaced CJK text must still fit the same title-safe area.
function wrap(ctx, value, width) {
  const rows = []
  for (const block of value.trim().split(/\r?\n/)) {
    let row = ''
    for (const word of block.trim().split(/\s+/)) {
      const joined = row ? row + ' ' + word : word
      if (ctx.measureText(joined).width <= width) {
        row = joined
      } else {
        if (row) rows.push(row)
        row = word
        if (ctx.measureText(row).width > width) {
          row = ''
          for (const { segment } of segmenter.segment(word)) {
            if (row && ctx.measureText(row + segment).width > width) {
              rows.push(row)
              row = ''
            }
            row += segment
          }
        }
      }
    }
    if (row) rows.push(row)
  }
  return rows
}

function fit(ctx, text, width, height, maxSize, weight, spacing, leading, single = false) {
  let lo = 0, hi = maxSize
  for (let i = 0; i < 10; i++) {
    const size = i ? (lo + hi) * .5 : hi
    font(ctx, size, weight, spacing)
    if (single ? ctx.measureText(text).width <= width :
      wrap(ctx, text, width).length * size * leading <= height) {
      lo = size
      if (!i) break
    } else hi = size
  }
  const size = Math.max(.5, lo)
  font(ctx, size, weight, spacing)
  const lines = single ? [text] : wrap(ctx, text, width)
  return { lines, height: lines.length * size * leading, step: size * leading, size, weight, spacing }
}

function plan(ctx, c) {
  const m = layout(c)
  const { wide, unit: u, measure: w, cap } = m
  const mark = u * (wide ? .042 : .044)
  const gap = u * (wide ? .038 : .028)
  const heading = Math.min(u * (wide ? .147 : .122), w * .245)
  const body = Math.min(u * (wide ? .037 : .039), cap * .235)
  const brand = fit(ctx, c.brand, w - mark * 1.45, .08 * u, mark * .87, 600, -.035, 1, true)
  const title = fit(ctx, c.title, w, cap * (c.subtitle ? .705 : 1.08), heading, 600, -.041, 1.072)
  const sub = fit(ctx, c.subtitle, w * .973, cap * .455, body, 400, -.012, 1.26)
  const close = fit(ctx, c.endcard || c.brand, w, cap * .86, heading * .76, 600, -.041, 1.08)
  return { ...m, mark, gap, brand, title, sub, close }
}

function lines(ctx, q, x, y, color, opacity) {
  if (opacity <= 0) return
  ctx.globalAlpha = opacity
  ctx.fillStyle = color
  font(ctx, q.size, q.weight, q.spacing)
  q.lines.forEach((s, i) => ctx.fillText(s, x, y + q.step * (i + .5)))
}

const cache = new WeakMap()

export function drawType(ctx, c, seconds) {
  const key = JSON.stringify([c.width, c.height, c.title, c.brand, c.subtitle, c.endcard])
  ctx.save()
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  if (cache.get(ctx)?.key !== key) cache.set(ctx, { key, m: plan(ctx, c) })
  const { wide, unit: u, left, axis, gap, mark, brand, title, sub, close } = cache.get(ctx).m
  const intensity = c.intensity * (c.motion === 'minimal' ? .37 : 1)
  const introduction = Math.min(1.2, c.duration * .18)
  const entrance = smooth(seconds / introduction * 1.25)
  const reveal = smooth((seconds / introduction - .25) / .75)
  const transition = Math.min(c.duration * .082, .65)
  const tail = c.duration - Math.min(4, c.duration * .21)
  const change = !!c.endcard.trim()
  const out = change ? smooth((seconds - tail + transition * .45) / transition) : 0
  const enter = change ? smooth((seconds - tail - transition * .35) / transition) : 0
  const top = (wide ? .118 : .081) * c.height

  // A pair of offset strokes gives the signature a consistent silhouette across formats.
  ctx.save()
  ctx.fillStyle = c.accent
  ctx.translate(left + mark * .10, top)
  ctx.transform(1, 0, -.31, 1, 0, 0)
  ctx.fillRect(mark * .04, -mark * .44, mark * .32, mark * .88)
  ctx.fillRect(mark * .51, -mark * (.22 + .22 * entrance), mark * .32, mark * .88)
  ctx.restore()
  lines(ctx, brand, left + mark * 1.43, top - brand.height * .5, c.ink, 1)

  const hasSub = sub.lines.length > 0
  const startY = axis - .5 * (title.height + (hasSub ? sub.height + gap * 1.22 : 0))
  const slide = u * .034 * intensity
  lines(ctx, title, left, startY + slide * (1 - entrance - out), c.ink, 1 - out)
  lines(ctx, sub, left + u * .002, startY + title.height + gap * 1.22 + slide * (1 - reveal - out),
    c.ink, .86 * reveal * (1 - out))
  const endY = axis - close.height * .5
  lines(ctx, close, left, endY + slide * (1 - enter), c.ink, enter)
  ctx.globalAlpha = 1
  const ruleY = enter ? endY + close.height + gap : startY + title.height + gap * .56
  const fraction = enter ? enter : 1 - out
  ctx.fillStyle = c.accent
  const ruleWidth = u * (enter ? .13 : .065) * (.20 + .80 * entrance) * fraction
  ctx.fillRect(left + u * .002, ruleY, ruleWidth, Math.max(1, u * .004))
  ctx.restore()
}

export function backdrop(ctx, c, { x, y, size } = layout(c)) {
  const { width, height } = c
  ctx.fillStyle = c.background
  ctx.fillRect(0, 0, width, height)
  const g = ctx.createRadialGradient(x, y, 0, x, y, size * .74)
  g.addColorStop(0, c.ink + '21')
  g.addColorStop(.67, c.ink + '06')
  g.addColorStop(1, c.ink + '00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, width, height)
  ctx.save()
  ctx.translate(x, y + size * .449)
  ctx.scale(1, .095)
  const floor = ctx.createRadialGradient(0, 0, 0, 0, 0, size * .37)
  floor.addColorStop(0, '#00000042')
  floor.addColorStop(1, '#00000000')
  ctx.fillStyle = floor
  ctx.fillRect(-size, -size, 2 * size, 2 * size)
  ctx.restore()
}
