import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import fontUrl from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2?inline'
import { buildAtlas } from './textAtlas'
import { buildFlower, STEM } from './petalCoordinates'
import { createGrowthTimeline } from './growthTimeline'
import { solidVertex, solidFragment, glowVertex, glowFragment } from './wordShaders'

const DEG = Math.PI / 180

async function start(msg) {
  try {
    const face = new FontFace('flor', `url(${fontUrl})`, { weight: '600' })
    document.fonts.add(await face.load())
  } catch (e) { console.warn('fuente', e) }
  // deja que el navegador pinte el corazón antes del cálculo pesado
  await new Promise((r) => setTimeout(r, 50))

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  let dpr = Math.min(window.devicePixelRatio, 2)
  renderer.setPixelRatio(dpr)
  renderer.setClearColor('#070306')
  document.body.prepend(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 250)
  const atlas = buildAtlas(window.FRASES, '"flor", Georgia, serif')
  const small = Math.min(innerWidth, innerHeight) < 700
  const flower = buildFlower(atlas.entries, { density: small ? 0.6 : 0.9 })
  console.info(`[flor] ${flower.count} frases`)

  const val = (value) => ({ value })
  const uniforms = {
    uTime: val(0), uGrow: val(0), uAssemble: val(0), uBudScale: val(0.16), uBloom: val(0),
    uLeaf: val(0), uLeafOpen: val(0), uSway: val(0), uDust: val(0),
    uB0: val(STEM.P0), uB1: val(STEM.P1), uB2: val(STEM.P2), uB3: val(STEM.P3), uHeadBase: val(flower.headBase),
    uMap: val(atlas.texture), uAtlasSize: val(new THREE.Vector2(atlas.canvas.width, atlas.canvas.height)),
  }

  /* ---- flor: una sola geometría instanciada ---- */
  const base = new THREE.PlaneGeometry(1, 1, 6, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = base.index
  geo.setAttribute('position', base.getAttribute('position'))
  geo.setAttribute('uv', base.getAttribute('uv'))
  for (const [k, arr] of Object.entries(flower.attributes)) {
    geo.setAttribute(k, new THREE.InstancedBufferAttribute(arr, arr.length / flower.count))
  }
  geo.instanceCount = flower.count
  const add = (opts, order) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, ...opts }))
    m.frustumCulled = false
    m.renderOrder = order
    scene.add(m)
    return m
  }
  // el reflejo es la misma flor dibujada al revés bajo el suelo, mucho más barato que un espejo real
  const solid = { vertexShader: solidVertex, fragmentShader: solidFragment, alphaToCoverage: true }
  add({ ...solid, uniforms: { ...uniforms, uMirror: val(1) } }, 0)
  add({ ...solid, uniforms: { ...uniforms, uMirror: val(0) } }, 1)
  const glow = add({
    vertexShader: glowVertex, fragmentShader: glowFragment, uniforms: { ...uniforms, uMirror: val(0) },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }, 2)

  /* ---- motas de luz ---- */
  const n = small ? 350 : 600, pos = new Float32Array(n * 3), seed = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 2 + Math.pow(Math.random(), 0.7) * 16
    pos.set([Math.cos(a) * r, Math.random() * 13, Math.sin(a) * r], i * 3)
    seed[i] = Math.random()
  }
  const dg = new THREE.BufferGeometry()
  dg.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  dg.setAttribute('seed', new THREE.BufferAttribute(seed, 1))
  const uPx = val(dpr)
  const dust = new THREE.Points(dg, new THREE.ShaderMaterial({
    uniforms: { uTime: uniforms.uTime, uDust: uniforms.uDust, uPx },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float seed; uniform float uTime, uDust, uPx; varying float vA, vS;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * (0.05 + seed * 0.08), 13.0);
        p.x += sin(uTime * 0.21 + seed * 40.0) * 0.35;
        p.z += cos(uTime * 0.17 + seed * 23.0) * 0.35;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_PointSize = min((1.2 + seed * 2.4) * uPx * (14.0 / -mv.z), 14.0 * uPx);
        vA = uDust * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * (0.7 + seed) + seed * 60.0), 2.0)) * smoothstep(0.0, 1.0, p.y);
        vS = seed;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vA, vS;
      void main() {
        float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5)) * vA * 0.6;
        gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.82), vec3(1.0, 0.86, 0.62), vS) * a, 1.0);
      }`,
  }))
  dust.frustumCulled = false
  dust.renderOrder = 3
  scene.add(dust)

  /* ---- cámara, controles y repetición ---- */
  const controls = new OrbitControls(camera, renderer.domElement)
  Object.assign(controls, {
    enabled: false, enableDamping: true, dampingFactor: 0.06, autoRotate: true, autoRotateSpeed: 0.5,
    minDistance: 3.5, maxDistance: 45, maxPolarAngle: Math.PI / 2 - 0.04, enablePan: false,
  })
  const curve = new THREE.CubicBezierCurve3(STEM.P0, STEM.P1, STEM.P2, STEM.P3)
  const cam = {}, target = new THREE.Vector3(), tip = new THREE.Vector3()
  let free = false, tl

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  addEventListener('resize', resize)
  resize()

  const play = () => {
    tl?.kill()
    free = controls.enabled = false
    tl = createGrowthTimeline(uniforms, cam, {
      portrait: camera.aspect < 1,
      onComplete: () => { free = controls.enabled = true; controls.target.copy(target); controls.update() },
    })
  }
  play()
  const q = new URLSearchParams(location.search)   // ?seek=18&pause para revisar un momento
  if (q.has('seek')) { tl.seek(Number(q.get('seek'))); if (q.has('pause')) tl.pause() }

  addEventListener('keydown', (e) => e.key.toLowerCase() === 'r' && play())
  // doble toque = repetir (solo toques cortos de un dedo, no arrastres)
  let down = null, lastTap = null
  addEventListener('pointerdown', (e) => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null })
  addEventListener('pointerup', (e) => {
    const tap = down && e.timeStamp - down.t < 250 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10
    if (!tap) { lastTap = null; return }
    if (lastTap && e.timeStamp - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      lastTap = null
      play()
    } else lastTap = { x: e.clientX, y: e.clientY, t: e.timeStamp }
  })

  let last = performance.now(), slow = 0, frames = 0
  renderer.setAnimationLoop((now) => {
    const dt = (now - last) / 1000
    last = now
    uniforms.uTime.value += Math.min(dt, 0.05)

    // si el teléfono va lento, baja la resolución por pasos
    if (dt < 0.5) { frames++; slow += dt }
    if (frames === 60) {
      if (slow / frames > 1 / 24 && dpr > 1.3) {
        dpr = Math.max(1.3, dpr - 0.35)
        renderer.setPixelRatio(dpr)
        uPx.value = dpr
      }
      frames = slow = 0
    }

    if (free) {
      // al acercarse, la vista sube hacia la flor para poder leer las frases
      const near = 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(controls.target), 6, 18)
      const dy = (cam.ty + (6.2 - cam.ty) * near - controls.target.y) * Math.min(1, dt * 4)
      controls.target.y += dy
      camera.position.y += dy
      controls.update()
    }
    else {
      curve.getPoint(uniforms.uGrow.value, tip)
      tip.y += 0.3 + 0.5 * uniforms.uBudScale.value
      target.set(0, cam.ty, 0).lerp(tip, cam.follow)
      const r = cam.radius * Math.pow(Math.min(1, camera.aspect), -0.6)
      const az = cam.az * DEG, el = cam.el * DEG
      camera.position.set(
        target.x + r * Math.cos(el) * Math.sin(az),
        Math.max(0.25, target.y + r * Math.sin(el)),
        target.z + r * Math.cos(el) * Math.cos(az))
      camera.lookAt(target)
    }
    glow.visible = uniforms.uAssemble.value < 1
    renderer.render(scene, camera)
  })
  msg.remove()
}

export function iniciarFlor(msg) {
  return start(msg).catch((e) => {
    console.error(e)
    msg.textContent = 'Tu navegador no pudo mostrar la animación. Prueba abrirla en Chrome o Safari.'
  })
}
