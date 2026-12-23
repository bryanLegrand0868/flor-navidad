import './estilos.css'
import { nevar } from './nieve'
import { iniciarFlor } from './flor'

// 24 de diciembre de 2026, 23:59, hora de Guatemala (UTC-6)
let APERTURA = Date.parse('2026-12-24T23:59:00-06:00')
if (__PREVIA__) APERTURA = Date.now() + Number(new URLSearchParams(location.search).get('en') || 0) * 1000

const $ = (id) => document.getElementById(id)
const pararNieve = nevar($('nieve'))

// Diferencia con la hora del servidor: así no basta con adelantar el reloj del teléfono.
let desfase = 0
async function sincronizar() {
  if (__PREVIA__) return
  try {
    const r = await fetch(location.pathname + '?t=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(5000) })
    const hora = Date.parse(r.headers.get('date'))
    if (hora) desfase = hora - Date.now()
  } catch { /* sin conexión: se usa la hora del teléfono */ }
}
const falta = () => APERTURA - (Date.now() + desfase)

function mostrarCarta() {
  const texto = new TextDecoder().decode(Uint8Array.from(atob(__CARTA__), (c) => c.charCodeAt(0)))
  const partes = texto.trim().split(/\r?\n\s*\r?\n/)
  const [, saludo, nombre] = partes[0].match(/^(.*?)\s+(PRINCESA.*)$/) || [null, partes[0], '']
  const span = document.createElement('span')
  span.textContent = nombre
  document.querySelector('h1').append(saludo + ' ', span)
  $('texto').append(...partes.slice(1, -2).map((t) => Object.assign(document.createElement('p'), { textContent: t })))
  $('firma').textContent = partes.at(-2)
  $('despedida').textContent = partes.at(-1)
  $('espera').hidden = true
  $('carta').hidden = false
}

$('abrir').addEventListener('click', () => {
  $('abrir').disabled = true
  $('carta').classList.add('sale')
  $('fondo').classList.add('sale')
  document.body.classList.add('flor')
  document.querySelector('meta[name=theme-color]').content = '#070306'
  setTimeout(() => {
    pararNieve()
    $('carta').remove()
    $('fondo').remove()
    $('msg').hidden = false
    iniciarFlor($('msg'))
  }, 950)
})

const cifras = Object.fromEntries([...document.querySelectorAll('[data-u]')].map((e) => [e.dataset.u, e]))
async function revisar() {
  if (falta() <= 0) {
    await sincronizar()   // confirma con el servidor antes de abrir
    if (falta() <= 0) return mostrarCarta()
  }
  const s = Math.ceil(falta() / 1000)
  cifras.d.textContent = Math.floor(s / 86400)
  cifras.h.textContent = Math.floor(s / 3600) % 24
  cifras.m.textContent = Math.floor(s / 60) % 60
  cifras.s.textContent = s % 60
  $('espera').hidden = false
  setTimeout(revisar, 1000 - (((Date.now() + desfase) % 1000) + 1000) % 1000 + 5)
}
sincronizar().then(revisar)
