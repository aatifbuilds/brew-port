// Dark is the default. Light is an opt-in saved on this phone (index.html applies it before first paint).
export type Theme = 'dark' | 'light'

const KEY = 'bp-theme'
const BAR: Record<Theme, string> = { dark: '#12100E', light: '#F6F1E8' }

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function setTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content', BAR[theme])
  try {
    if (theme === 'light') localStorage.setItem(KEY, 'light')
    else localStorage.removeItem(KEY)
  } catch { /* private mode: the choice lasts for this visit only */ }
}
