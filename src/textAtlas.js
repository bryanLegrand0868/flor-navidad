import * as THREE from 'three'

const CELL = 128, PAD = 16, W = 2048

// Dibuja cada frase una vez en una textura; la flor reutiliza esas imágenes miles de veces.
export function buildAtlas(phrases, family) {
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  const measured = phrases.map((text) => {
    let px = 99
    const measure = () => { g.font = `600 ${px}px ${family}`; return g.measureText(text) }
    let m = measure()
    const fit = Math.min(1,
      (CELL - PAD * 1.5) / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
      (W - PAD * 2) / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 1))
    px *= fit
    m = measure()
    return { text, px, m, w: Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + PAD * 2 }
  })
  let x = 0, y = 0
  for (const e of measured) {
    if (x + e.w > W) { x = 0; y += CELL }
    e.x = x; e.y = y; x += e.w
  }
  const H = THREE.MathUtils.ceilPowerOfTwo(y + CELL)
  canvas.width = W
  canvas.height = H
  g.fillStyle = '#fff'
  const entries = measured.map((e) => {
    g.font = `600 ${e.px}px ${family}`
    g.fillText(e.text, e.x + PAD + e.m.actualBoundingBoxLeft,
      e.y + CELL / 2 + (e.m.actualBoundingBoxAscent - e.m.actualBoundingBoxDescent) / 2)
    return { lang: e.text, aspect: e.w / CELL, uv: [e.x / W, 1 - (e.y + CELL) / H, (e.x + e.w) / W, 1 - e.y / H] }
  })
  const texture = new THREE.CanvasTexture(canvas)
  texture.anisotropy = 8
  // Picker necesita una bolsa de al menos 24 elementos
  const bag = []
  while (bag.length < 24) bag.push(...entries)
  return { texture, entries: bag, canvas }
}
