import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Todo (JS, CSS y fuentes) queda dentro de un solo index.html.
// El texto sale de carta.txt (solo local, no se sube) y va codificado, no en texto legible.
export default defineConfig(({ mode }) => ({
  plugins: [viteSingleFile()],
  define: {
    __CARTA__: JSON.stringify(Buffer.from(readFileSync('carta.txt', 'utf8'), 'utf8').toString('base64')),
    __PREVIA__: JSON.stringify(mode === 'previa'),
  },
  build: {
    outDir: mode === 'previa' ? 'dist-previa' : 'dist',
    assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 2000,
  },
}))
