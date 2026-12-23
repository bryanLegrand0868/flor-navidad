// Nieve ligera en 2D. Devuelve una función para detenerla.
export function nevar(canvas) {
  const g = canvas.getContext('2d')
  const quieta = matchMedia('(prefers-reduced-motion: reduce)').matches
  const copos = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2, f: Math.random() * 6.3 }))
  let id, antes = performance.now()
  const pinta = (t) => {
    const dt = Math.min((t - antes) / 1000, 0.1)
    antes = t
    g.clearRect(0, 0, canvas.width, canvas.height)
    g.fillStyle = '#ffffffcc'
    g.beginPath()
    for (const c of copos) {
      c.y = (c.y + dt * (0.02 + c.r * 0.014)) % 1.02
      const x = c.x * innerWidth + Math.sin(t / 1800 + c.f) * 14, y = c.y * innerHeight
      g.moveTo(x + c.r, y)
      g.arc(x, y, c.r, 0, 6.3)
    }
    g.fill()
    if (!quieta) id = requestAnimationFrame(pinta)
  }
  const ajusta = () => {
    const d = Math.min(devicePixelRatio, 2)
    canvas.width = innerWidth * d
    canvas.height = innerHeight * d
    g.setTransform(d, 0, 0, d, 0, 0)
    if (quieta) pinta(performance.now())
  }
  addEventListener('resize', ajusta)
  ajusta()
  if (!quieta) id = requestAnimationFrame(pinta)
  return () => { cancelAnimationFrame(id); removeEventListener('resize', ajusta) }
}
