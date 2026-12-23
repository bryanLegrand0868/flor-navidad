import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Todo (JS, CSS y fuente) queda dentro de dist/index.html
export default defineConfig({ plugins: [viteSingleFile()], build: { assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 2000 } })
