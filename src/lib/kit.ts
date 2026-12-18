// Data of the "I found something" kit: platforms, and the law and contacts of each country.
// The facts (numbers, legal references, links) live in src-tauri/data/kit.json, which the Rust side also
// reads to allow those links and no others. Explanations are dictionary keys: kit.law.<CC>, kit.file.<CC>.
import data from '../../src-tauri/data/kit.json'
import { locale } from './i18n'
import { prefs } from './prefs.svelte'
import type { Lang } from './types'

export interface Link {
  /** law, police, report, dpa (countries); policy, help, contact, refund (platforms). Its label is kit.link.<kind>. */
  kind: string
  /** Name of the site or body, not translated (Légifrance, CNIL). */
  name: string
  url: string
}

export interface Platform {
  id: string
  name: string
  links: Link[]
}

export interface Country {
  /** ISO 3166-1 alpha-2 code, or XX for the generic advice. */
  id: string
  /** Emergency number, then police number when it differs. */
  emergency: string
  police?: string
  /** Legal references, as written in the country (not translated). */
  refs: string[]
  links: Link[]
}

export const PLATFORMS = (data as unknown as { platforms: Platform[] }).platforms ?? []
export const COUNTRIES = (data as unknown as { countries: Country[] }).countries ?? []
export const GENERIC = 'XX'

/** Country of the kit and of the reports: the user's choice, else the guess. */
export const currentCountry = (): string => (prefs.country === GENERIC ? GENERIC : (known(prefs.country) ?? guessCountry()))
export const countryOf = (id: string): Country | undefined => COUNTRIES.find((c) => c.id === id)

/** Country name in the interface language, from the browser's own data. */
export function countryName(id: string, lang: Lang = prefs.lang): string {
  if (id === GENERIC) return ''
  try {
    return new Intl.DisplayNames([locale(lang)], { type: 'region' }).of(id) ?? id
  } catch {
    return id
  }
}

// Time zones of the countries the kit covers; the computer's clock usually follows the trip.
const ZONES: Record<string, string> = {
  'Europe/Paris': 'FR', 'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Africa/Ceuta': 'ES', 'Europe/Rome': 'IT',
  'Europe/Berlin': 'DE', 'Europe/Busingen': 'DE', 'Europe/Lisbon': 'PT', 'Atlantic/Madeira': 'PT', 'Atlantic/Azores': 'PT',
  'Europe/Athens': 'GR', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT',
  'Europe/Zagreb': 'HR', 'Europe/Dublin': 'IE', 'Europe/London': 'GB', 'Europe/Kiev': 'UA', 'Europe/Kyiv': 'UA',
  'Europe/Istanbul': 'TR', 'Asia/Istanbul': 'TR', 'Africa/Casablanca': 'MA', 'Africa/Tunis': 'TN', 'Africa/Cairo': 'EG',
  'Asia/Dubai': 'AE', 'Asia/Bangkok': 'TH', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Jayapura': 'ID',
  'Asia/Pontianak': 'ID', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN', 'Asia/Urumqi': 'CN',
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Pacific/Auckland': 'NZ', 'Africa/Johannesburg': 'ZA',
}
const PREFIXES: [string, string][] = [
  ['America/Argentina/', 'AR'], ['Australia/', 'AU'],
]
const AMERICAS: Record<string, string[]> = {
  US: ['New_York', 'Chicago', 'Denver', 'Los_Angeles', 'Phoenix', 'Anchorage', 'Juneau', 'Detroit', 'Boise', 'Adak', 'Nome', 'Sitka', 'Indiana/', 'Kentucky/', 'North_Dakota/', 'Menominee'],
  CA: ['Toronto', 'Vancouver', 'Edmonton', 'Winnipeg', 'Halifax', 'St_Johns', 'Regina', 'Moncton', 'Whitehorse', 'Iqaluit'],
  MX: ['Mexico_City', 'Cancun', 'Tijuana', 'Monterrey', 'Merida', 'Chihuahua', 'Hermosillo', 'Mazatlan', 'Bahia_Banderas', 'Matamoros'],
  BR: ['Sao_Paulo', 'Manaus', 'Fortaleza', 'Recife', 'Bahia', 'Belem', 'Maceio', 'Cuiaba', 'Campo_Grande', 'Porto_Velho', 'Rio_Branco', 'Noronha'],
}
const RUSSIA = /^(Europe\/(Moscow|Samara|Kaliningrad|Volgograd|Kirov|Astrakhan|Saratov|Ulyanovsk)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Barnaul|Tomsk|Novokuznetsk|Krasnoyarsk|Irkutsk|Chita|Yakutsk|Khandyga|Vladivostok|Ust-Nera|Magadan|Sakhalin|Srednekolymsk|Kamchatka|Anadyr))$/

function zoneCountry(zone: string): string | null {
  if (ZONES[zone]) return ZONES[zone]
  for (const [p, c] of PREFIXES) if (zone.startsWith(p)) return c
  if (zone === 'Pacific/Honolulu') return 'US'
  if (RUSSIA.test(zone)) return 'RU'
  if (zone.startsWith('America/')) {
    const rest = zone.slice(8)
    for (const [c, list] of Object.entries(AMERICAS)) if (list.some((z) => (z.endsWith('/') ? rest.startsWith(z) : rest === z))) return c
  }
  return null
}

const known = (id: string | null | undefined) => (id && COUNTRIES.some((c) => c.id === id) ? id : null)

/** Best guess of the country the user is in: time zone, then the region of the system language. */
export function guessCountry(): string {
  let zone = ''
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  } catch {
    // no time zone data
  }
  const fromZone = known(zoneCountry(zone))
  if (fromZone) return fromZone
  for (const tag of navigator.languages ?? [navigator.language]) {
    const region = known(tag.split('-')[1]?.toUpperCase())
    if (region) return region
  }
  return GENERIC
}
