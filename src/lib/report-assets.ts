// Brand assets embedded in exported reports. They are fetched from the app bundle only when a report is built.
import logoSvg from '../assets/logo.svg?raw'
import maskUrl from '../assets/sentry-mask.png?url'
import sans400 from '../assets/fonts/ibm-plex-sans-latin-400-normal.woff2?url'
import sans500 from '../assets/fonts/ibm-plex-sans-latin-500-normal.woff2?url'
import sans600 from '../assets/fonts/ibm-plex-sans-latin-600-normal.woff2?url'
import mono400 from '../assets/fonts/ibm-plex-mono-latin-400-normal.woff2?url'
import serif500 from '../assets/fonts/cormorant-garamond-latin-500-normal.woff2?url'
import sans400c from '../assets/fonts/ibm-plex-sans-cyrillic-400-normal.woff2?url'
import sans500c from '../assets/fonts/ibm-plex-sans-cyrillic-500-normal.woff2?url'
import sans600c from '../assets/fonts/ibm-plex-sans-cyrillic-600-normal.woff2?url'
import mono400c from '../assets/fonts/ibm-plex-mono-cyrillic-400-normal.woff2?url'
import serif500c from '../assets/fonts/cormorant-garamond-cyrillic-500-normal.woff2?url'
// pdfmake cannot subset woff2, so the PDF uses TTF fonts that merge the latin and cyrillic subsets (see scripts/make_pdf_fonts.mjs).
import ttfSans400 from '../assets/pdf/plex-sans-400.ttf?url'
import ttfSans500 from '../assets/pdf/plex-sans-500.ttf?url'
import ttfSans600 from '../assets/pdf/plex-sans-600.ttf?url'
import ttfMono400 from '../assets/pdf/plex-mono-400.ttf?url'
import ttfMono500 from '../assets/pdf/plex-mono-500.ttf?url'
import ttfSerif500 from '../assets/pdf/cormorant-500.ttf?url'

export { logoSvg }

export async function base64(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`asset ${url}: ${res.status}`)
  const bytes = new Uint8Array(await res.arrayBuffer())
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** The Sentry mask as a PNG data URL. */
export async function maskDataUrl(): Promise<string> {
  return `data:image/png;base64,${await base64(maskUrl)}`
}

const CYRILLIC = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'

/** @font-face rules with the fonts inlined, so the HTML report needs no network or installed font.
 * The cyrillic subsets are added only when the report contains cyrillic text. */
export async function inlineFontFaces(cyrillic = false): Promise<string> {
  const faces: [string, number, string, string?][] = [
    ['IBM Plex Sans', 400, sans400],
    ['IBM Plex Sans', 500, sans500],
    ['IBM Plex Sans', 600, sans600],
    ['IBM Plex Mono', 400, mono400],
    ['Cormorant Garamond', 500, serif500],
  ]
  if (cyrillic)
    faces.push(
      ['IBM Plex Sans', 400, sans400c, CYRILLIC],
      ['IBM Plex Sans', 500, sans500c, CYRILLIC],
      ['IBM Plex Sans', 600, sans600c, CYRILLIC],
      ['IBM Plex Mono', 400, mono400c, CYRILLIC],
      ['Cormorant Garamond', 500, serif500c, CYRILLIC],
    )
  const rules = await Promise.all(
    faces.map(async ([family, weight, url, range]) =>
      `@font-face{font-family:'${family}';font-weight:${weight};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${await base64(url)}) format('woff2')${range ? `;unicode-range:${range}` : ''}}`,
    ),
  )
  return rules.join('\n')
}

/** pdfmake virtual file system: file name to base64 TTF. */
export async function pdfFonts(): Promise<Record<string, string>> {
  const files: Record<string, string> = {
    'sans-400.ttf': ttfSans400,
    'sans-500.ttf': ttfSans500,
    'sans-600.ttf': ttfSans600,
    'mono-400.ttf': ttfMono400,
    'mono-500.ttf': ttfMono500,
    'serif-500.ttf': ttfSerif500,
  }
  const entries = await Promise.all(Object.entries(files).map(async ([name, url]) => [name, await base64(url)] as const))
  return Object.fromEntries(entries)
}
