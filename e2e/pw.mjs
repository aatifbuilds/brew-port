// Loads the playwright-core that ships with the global playwright-cli (no extra install).
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
const root = execSync('npm root -g').toString().trim()
const require = createRequire(`${root}/@playwright/cli/node_modules/playwright-core/package.json`)
const pw = require('playwright-core')
import { homedir } from 'node:os'
import { existsSync } from 'node:fs'
const shell = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1252/chrome-headless-shell-mac-arm64/chrome-headless-shell`
export const chromium = { launch: (o = {}) => pw.chromium.launch({ ...(existsSync(shell) ? { executablePath: shell } : {}), ...o }) }
export const { webkit, devices } = pw
export const BASE = process.env.BASE_URL ?? 'http://localhost:5180/'
