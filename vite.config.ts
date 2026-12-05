import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Served from the domain root on Vercel. BASE_PATH overrides it for a sub-path host.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
})
