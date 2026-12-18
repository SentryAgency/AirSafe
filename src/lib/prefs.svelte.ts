import type { Lang } from './types'

export type Theme = 'dark' | 'light'

export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v == null ? fallback : (JSON.parse(v) as T)
  } catch {
    return fallback
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}

/** First language of the system that the app speaks, else English. */
function systemLang(): Lang {
  const all: Lang[] = ['fr', 'en', 'de', 'es', 'it', 'ru']
  for (const tag of navigator.languages ?? [navigator.language]) {
    const base = tag.toLowerCase().split('-')[0] as Lang
    if (all.includes(base)) return base
  }
  return 'en'
}

const sys = matchMedia('(prefers-color-scheme: light)')
const storedTheme = load<Theme | null>('airsafe.theme', null)
let themeChosen = storedTheme != null

export const prefs = $state({
  lang: load<Lang | null>('airsafe.lang', null) ?? systemLang(),
  theme: storedTheme ?? (sys.matches ? 'light' : 'dark'),
  /** Country and platform chosen in the kit; null until the user picks one (the kit then guesses). */
  country: load<string | null>('airsafe.country', null),
  platform: load<string>('airsafe.platform', 'airbnb'),
} as { lang: Lang; theme: Theme; country: string | null; platform: string })

function apply() {
  document.documentElement.dataset.theme = prefs.theme
  document.documentElement.lang = prefs.lang
}
apply()

sys.addEventListener('change', (e) => {
  if (themeChosen) return
  prefs.theme = e.matches ? 'light' : 'dark'
  apply()
})

export function toggleTheme() {
  prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark'
  themeChosen = true
  save('airsafe.theme', prefs.theme)
  apply()
}

export function setCountry(id: string) {
  prefs.country = id
  save('airsafe.country', id)
}

export function setPlatform(id: string) {
  prefs.platform = id
  save('airsafe.platform', id)
}

export function setLang(lang: Lang) {
  prefs.lang = lang
  save('airsafe.lang', prefs.lang)
  apply()
}
