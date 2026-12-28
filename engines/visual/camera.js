// Both the preview and HyperFrames seek by output frame. The end timestamp
// belongs to the next shot, so the final pose lands one frame before it.
export function cameraAt(scene, frame, fps) {
  const move = scene.cameraMove
  if (!move) return null
  const start = Math.round(scene.start * fps)
  const last = Math.round(scene.end * fps) - 1
  const t = Math.max(0, Math.min(1, (frame - start) / (last - start)))
  const u = move.easing === 'smooth' ? t * t * (3 - 2 * t)
    : move.easing === 'ease-in' ? t * t
    : move.easing === 'ease-out' ? t * (2 - t) : t
  const value = key => (move.from[key] ?? 0) * (1 - u) + (move.to[key] ?? 0) * u
  return {zoom:value('zoom') / 100, x:value('x') / 100, y:value('y') / 100, orbit:value('orbit') * Math.PI / 180}
}
