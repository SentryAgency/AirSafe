// Writes the TTF fonts of the PDF report into src/assets/pdf from the app's woff2 subsets.
// pdfmake (through fontkit) cannot subset woff2 fonts, so the PDF embeds TTF files, and one PDF font must hold
// both the latin and the cyrillic subset (Russian reports also print latin device names): fontTools merges them.
// Run: npm run pdf-fonts (only needed when the fonts in src/assets/fonts change).
// Needs Python with fontTools (pip install fonttools); set PYTHON to pick the interpreter.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { decompress } from 'wawoff2'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, 'src/assets/fonts')
const dst = join(root, 'src/assets/pdf')
const files = {
  'ibm-plex-sans-*-400-normal': 'plex-sans-400',
  'ibm-plex-sans-*-500-normal': 'plex-sans-500',
  'ibm-plex-sans-*-600-normal': 'plex-sans-600',
  'ibm-plex-mono-*-400-normal': 'plex-mono-400',
  'ibm-plex-mono-*-500-normal': 'plex-mono-500',
  'cormorant-garamond-*-500-normal': 'cormorant-500',
}
const subsets = ['latin', 'cyrillic']
const merge = `
import sys
from fontTools.merge import Merger
Merger().merge(sys.argv[2:]).save(sys.argv[1])
`

mkdirSync(dst, { recursive: true })
const tmp = mkdtempSync(join(tmpdir(), 'airsafe-fonts-'))
try {
  for (const [pattern, to] of Object.entries(files)) {
    const parts = []
    for (const s of subsets) {
      const ttf = join(tmp, `${to}-${s}.ttf`)
      writeFileSync(ttf, Buffer.from(await decompress(readFileSync(join(src, `${pattern.replace('*', s)}.woff2`)))))
      parts.push(ttf)
    }
    const out = join(dst, `${to}.ttf`)
    execFileSync(process.env.PYTHON || 'python', ['-c', merge, out, ...parts], { stdio: 'inherit' })
    console.log(`${to}.ttf  ${Math.round(statSync(out).size / 1024)} KiB`)
  }
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
