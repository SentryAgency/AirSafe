import { prefs } from './prefs.svelte'
import { de } from './locales/de'
import { en } from './locales/en'
import { es } from './locales/es'
import { fr, type Key } from './locales/fr'
import { it } from './locales/it'
import { ru } from './locales/ru'
import type { Lang, Txt } from './types'

/** The six languages of the app and of undoxgroup.com, named in their own language for the picker. */
export const LANGS: { id: Lang; name: string; locale: string }[] = [
  { id: 'fr', name: 'Français', locale: 'fr-FR' },
  { id: 'en', name: 'English', locale: 'en-GB' },
  { id: 'de', name: 'Deutsch', locale: 'de-DE' },
  { id: 'es', name: 'Español', locale: 'es-ES' },
  { id: 'it', name: 'Italiano', locale: 'it-IT' },
  { id: 'ru', name: 'Русский', locale: 'ru-RU' },
]

const dicts: Record<Lang, Partial<Record<Key, string>>> = { fr, en, de, es, it, ru }
export type { Key }

/** BCP 47 locale used for dates and numbers. */
export const locale = (lang: Lang = prefs.lang) => LANGS.find((l) => l.id === lang)?.locale ?? 'en-GB'

const plurals = new Map<Lang, Intl.PluralRules>()
/** Index of the plural form: "one|many", or "one|few|many" for Russian. */
function form(lang: Lang, n: number, count: number): number {
  let rules = plurals.get(lang)
  if (!rules) plurals.set(lang, (rules = new Intl.PluralRules(locale(lang))))
  const cat = rules.select(n)
  if (cat === 'one') return 0
  return count === 3 && cat === 'few' ? 1 : count - 1
}

/** Translate. Reads `prefs.lang`, so templates update when the language changes. A key missing in a language falls back to English. */
export function t(key: Key, params?: Record<string, string | number>, lang: Lang = prefs.lang): string {
  let s = dicts[lang][key] ?? en[key] ?? key
  if (s.includes('|')) {
    const forms = s.split('|')
    s = forms[form(lang, Number(params?.n ?? 0), forms.length)]
  }
  if (params) for (const k in params) s = s.replaceAll(`{${k}}`, String(params[k]))
  return s
}

/** True when the dictionaries hold `key` (keys built at run time, such as kit.law.<CC>). */
export const hasKey = (key: string): key is Key => key in fr

/** A text sent by the Rust side: a dictionary key and its parameters. */
export function tx(v: Txt | null | undefined, lang: Lang = prefs.lang): string {
  return v ? t(v.k as Key, v.p, lang) : ''
}

export function duration(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  const m = Math.floor(s / 60)
  return s % 60 ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${m} min`
}

export function clock(ts: number, lang: Lang = prefs.lang): string {
  return new Date(ts).toLocaleTimeString(locale(lang), { hour: '2-digit', minute: '2-digit' })
}
