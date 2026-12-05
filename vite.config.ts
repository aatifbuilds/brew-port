import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves the site under /brew-port/; local dev stays at /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? (process.env.BASE_PATH ?? '/brew-port/') : '/',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
}))
