// PDF version of the report, laid out with pdfmake in the Papier inks. Loaded on demand: pdfmake and the
// fonts only reach memory when the user exports a PDF.
import type { Content, ContentTable, ContentText, TDocumentDefinitions, TFontDictionary } from 'pdfmake/interfaces'
import { buildModel, INK, isCard, LEVEL_COLOR, VERDICT_COLOR, type DeviceView, type ReportInput, type ReportModel } from './report'
import { logoSvg, maskDataUrl, pdfFonts } from './report-assets'

const W = 595.28 - 2 * 50 // A4 width minus the side margins

// The embedded fonts hold the latin and cyrillic subsets. Characters they lack (a device name in another script, an emoji)
// fall back to their base letter or to "?", so the PDF never shows empty boxes.
const COVERED = /[\x20-\x7e\xa0-\xb4\xb6-\xff\u0131\u0152\u0153\u02bb\u02bc\u02c6\u02da\u02dc\u2013\u2014\u2018-\u201a\u201c-\u201e\u2022\u2026\u2032\u2033\u2039\u203a\u2044\u20ac\u2122\u2191\u2193\u2212\u0400-\u045f\u0490\u0491\u04b0\u04b1\u2116]/
const COMBINING = /[\u0300-\u036f]/
const COMBINING_ALL = new RegExp(COMBINING.source, 'g')
function S(s: string): string {
  let out = ''
  // NFC first: a name that arrives decomposed (e + combining accent) becomes one covered letter.
  for (const ch of s.normalize('NFC').replace(/[\u202f\u2007\u2009]/g, '\u00a0').replace(/[\r\n\t]+/g, ' ')) {
    if (COVERED.test(ch)) out += ch
    else if (COMBINING.test(ch)) continue // a lone accent is dropped
    else {
      const base = ch.normalize('NFD').replace(COMBINING_ALL, '')
      out += base && [...base].every((c) => COVERED.test(c)) ? base : '?'
    }
  }
  return out
}

const fonts: TFontDictionary = {
  Plex: { normal: 'sans-400.ttf', bold: 'sans-600.ttf', italics: 'sans-400.ttf', bolditalics: 'sans-600.ttf' },
  PlexMedium: { normal: 'sans-500.ttf', bold: 'sans-600.ttf', italics: 'sans-500.ttf', bolditalics: 'sans-600.ttf' },
  Mono: { normal: 'mono-400.ttf', bold: 'mono-500.ttf', italics: 'mono-400.ttf', bolditalics: 'mono-500.ttf' },
  Serif: { normal: 'serif-500.ttf', bold: 'serif-500.ttf', italics: 'serif-500.ttf', bolditalics: 'serif-500.ttf' },
}

const cap = (text: string, color: string = INK.text3): ContentText => ({ text: S(text).toUpperCase(), font: 'Mono', bold: true, fontSize: 6.8, characterSpacing: 0.9, color })
const square = (color: string, size = 5, y = 3.2): Content => ({ canvas: [{ type: 'rect', x: 0, y, w: size, h: size, color }], width: size + 6 }) as Content

/** A table drawn only with hairlines between rows. */
function ruled(body: Content[][], widths: (number | string)[], top = INK.line): ContentTable {
  return {
    table: { widths, body },
    layout: {
      hLineWidth: (i, node) => (i === 0 ? 0.6 : i === node.table.body.length ? 0.6 : 0.5),
      hLineColor: (i) => (i === 0 ? top : INK.line),
      vLineWidth: () => 0,
      paddingLeft: (i) => (i === 0 ? 0 : 8),
      paddingRight: () => 0,
      paddingTop: () => 4,
      paddingBottom: () => 3.5,
    },
  }
}

function pill(text: string, color: string, tint: string): Content {
  return {
    table: { body: [[{ text: S(text).toUpperCase(), font: 'Mono', bold: true, fontSize: 6.8, characterSpacing: 0.6, color, fillColor: tint, noWrap: true, margin: [0, 0.5, 0, -0.5] }]] },
    layout: {
      hLineWidth: () => 0.6,
      vLineWidth: () => 0.6,
      hLineColor: () => color,
      vLineColor: () => color,
      paddingLeft: () => 5,
      paddingRight: () => 5,
      paddingTop: () => 3,
      paddingBottom: () => 2,
    },
    width: 'auto',
  } as Content
}

/** Rough height of a card in points. Only a card that fits on a page is kept in one piece. */
const cardHeight = (d: DeviceView) =>
  70 + (d.score != null ? 20 : 0) + d.rows.length * 18 + d.evidence.reduce((h, e) => h + 16 + Math.floor(e.text.length / 85) * 12 + (e.detail ? 11 : 0), 10)
const FITS = 560

function device(d: DeviceView, scoreLabel: string): Content {
  const c = VERDICT_COLOR[d.verdict]
  const inner: Content[] = [
    {
      columns: [
        { stack: [{ text: S(d.title), font: 'Plex', bold: true, fontSize: 11.5, lineHeight: 1.15 }, { text: S(d.sub), fontSize: 8.8, color: INK.text2, margin: [0, 1.5, 0, 0] }], width: '*' },
        pill(d.verdictLabel, c.text, c.tint),
      ],
      columnGap: 12,
    },
  ]
  if (d.score != null) {
    inner.push({
      columns: [
        { text: S(scoreLabel), fontSize: 8.3, color: INK.text3, width: 'auto', margin: [0, 0, 0, 0] },
        // Fill and remaining track side by side, so the two shapes never overlap.
        { canvas: [{ type: 'rect', x: 0, y: 4, w: (120 * d.score) / 100, h: 3, color: c.mark }, { type: 'rect', x: (120 * d.score) / 100, y: 4, w: 120 - (120 * d.score) / 100, h: 3, color: INK.line }], width: 120 },
        { text: `${d.score} / 100`, font: 'Mono', fontSize: 8.3, width: 'auto' },
      ],
      columnGap: 10,
      margin: [0, 9, 0, 0],
    })
  }
  if (d.rows.length) {
    inner.push({
      ...ruled(
        d.rows.map(([k, v]) => [
          { text: S(k), fontSize: 8.5, color: INK.text3 },
          { text: S(v), font: 'Mono', fontSize: 8.3 },
        ]),
        [92, '*'],
      ),
      margin: [0, 9, 0, 0],
    })
  }
  if (d.evidence.length) {
    inner.push({
      stack: d.evidence.map((e) => ({
        columns: [
          square(LEVEL_COLOR[e.level], 5, 3.4),
          {
            stack: [{ text: S(e.text), fontSize: 9, lineHeight: 1.25 }, ...(e.detail ? [{ text: S(e.detail), font: 'Mono', fontSize: 7.6, color: INK.text3, margin: [0, 1, 0, 0] } as Content] : [])],
            width: '*',
          },
        ],
        margin: [0, 0, 0, 5],
      })),
      margin: [0, 10, 0, 0],
    })
  }
  return {
    // pdfmake drops whatever does not fit when an unbreakable block is taller than a page.
    unbreakable: cardHeight(d) < FITS,
    margin: [0, 0, 0, 9],
    table: { widths: [3, '*'], body: [[{ text: '', fillColor: c.mark }, { stack: inner, margin: [14, 11, 14, 8] }]] },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: (i) => (i === 2 ? 0.5 : 0),
      hLineColor: () => INK.line,
      vLineColor: () => INK.line,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
  }
}

/** Identified and unrecognised devices: one ruled row each. */
function compact(list: DeviceView[], m: ReportModel): Content {
  const th = (text: string): Content => ({ ...cap(text), margin: [0, 0, 0, 2] })
  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: ['*', 70, 112],
      body: [
        [th(m.labels.device), th(m.labels.source), th(m.labels.addr)],
        ...list.map((d) => [
          {
            stack: [
              { text: S(d.title), font: 'PlexMedium', fontSize: 9.2 },
              { text: S(d.sub), fontSize: 8.3, color: INK.text2 },
              ...(d.verdict === 'unknown' ? d.evidence.map((e) => ({ text: S(e.text), fontSize: 7.8, color: INK.text3 }) as Content) : []),
            ],
          },
          { text: S(d.source), fontSize: 8.5, color: INK.text2 },
          { text: S(d.addr), font: 'Mono', fontSize: 8, noWrap: true },
        ]),
      ],
    },
    layout: {
      hLineWidth: (i) => (i === 0 ? 0 : i === 1 ? 0.7 : 0.5),
      hLineColor: (i) => (i === 1 ? INK.strong : INK.line),
      vLineWidth: () => 0,
      paddingLeft: (i) => (i === 0 ? 0 : 8),
      paddingRight: () => 0,
      paddingTop: (i) => (i === 0 ? 0 : 5),
      paddingBottom: () => 4.5,
    },
  }
}

const h2 = (text: string, extra = ''): Content => ({
  stack: [
    { text: [{ text: S(text), font: 'Plex', bold: true, fontSize: 14 }, ...(extra ? [{ text: `   ${S(extra)}`, fontSize: 9, color: INK.text3 }] : [])] },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: W, y2: 0, lineWidth: 0.7, lineColor: INK.strong }], margin: [0, 6, 0, 0] },
  ],
  margin: [0, 26, 0, 10],
})

export async function buildPdf(r: ReportInput): Promise<Uint8Array> {
  const m = buildModel(r)
  const [mod, vfs, mask] = await Promise.all([import('pdfmake/build/pdfmake'), pdfFonts(), maskDataUrl()])
  const pdfMake = (mod as unknown as { default?: typeof mod }).default ?? mod
  const a = m.alert
  const ac = a.tone === 'none' ? { mark: INK.strong, text: INK.text, tint: INK.paper } : VERDICT_COLOR[a.tone]

  const content: Content[] = [
    // Masthead
    {
      columns: [
        { svg: logoSvg, width: 30 },
        { stack: [{ text: 'AirSafe', font: 'Plex', bold: true, fontSize: 13.5 }, cap(m.labels.by)], width: '*', margin: [9, 2, 0, 0] },
        { stack: [{ ...cap(m.kicker), alignment: 'right' }, { text: S(m.dateShort), fontSize: 9, color: INK.text2, alignment: 'right', margin: [0, 2, 0, 0] }], width: 'auto', margin: [0, 4, 0, 0] },
      ],
    },
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: W, y2: 0, lineWidth: 0.7, lineColor: INK.strong }], margin: [0, 12, 0, 0] },
    { text: S(m.heading), font: 'Serif', fontSize: 34, lineHeight: 1, margin: [0, 22, 0, 4] },
    { text: S(m.generated), fontSize: 8.8, color: INK.text3 },
    // Verdict
    {
      table: { widths: [3.5, '*'], body: [[{ text: '', fillColor: ac.mark }, { stack: [{ text: S(a.title), font: 'Plex', bold: true, fontSize: 13, color: ac.text }, { text: S(a.text), fontSize: 9.2, color: INK.text2, margin: [0, 3, 0, 0], lineHeight: 1.25 }], fillColor: ac.tint, margin: [14, 11, 14, 11] }]] },
      layout: 'noBorders',
      margin: [0, 18, 0, 0],
    },
    // Figures
    {
      table: {
        widths: ['*', '*', '*', '*'],
        body: [
          m.stats.map((s) => ({
            stack: [
              { text: String(s.n), font: 'PlexMedium', fontSize: 21, color: s.n && (s.verdict === 'suspect' || s.verdict === 'check') ? VERDICT_COLOR[s.verdict].text : INK.text },
              { text: S(s.label), fontSize: 8.3, color: INK.text2 },
            ],
          })),
        ],
      },
      layout: {
        hLineWidth: (i) => (i === 0 ? 0.7 : 0.5),
        hLineColor: (i) => (i === 0 ? INK.strong : INK.line),
        vLineWidth: (i) => (i === 0 || i === 4 ? 0 : 0.5),
        vLineColor: () => INK.line,
        paddingLeft: (i) => (i === 0 ? 0 : 12),
        paddingRight: () => 0,
        paddingTop: () => 8,
        paddingBottom: () => 8,
      },
      margin: [0, 16, 0, 0],
    },
    { ...ruled(m.meta.map(([k, v]) => [{ text: S(k), fontSize: 8.8, color: INK.text3 }, { text: S(v), fontSize: 8.8 }]), [92, '*'], INK.line), margin: [0, 14, 0, 0] },
  ]

  if (m.groups.length) {
    // The section heading and legend stay on the page of the first group.
    let lead: Content[] = [
      h2(m.labels.devices),
      {
        columns: [
          { ...cap(m.legend.label), width: 'auto', margin: [0, 1.5, 6, 0] },
          ...m.legend.levels.map((l) => ({ columns: [square(LEVEL_COLOR[l.level], 5, 2.6), { text: S(l.label), fontSize: 8.3, color: INK.text3, width: 'auto' }], width: 'auto' }) as Content),
        ],
        columnGap: 12,
        margin: [0, -2, 0, 4],
      },
    ]
    for (const g of m.groups) {
      const head: Content = {
        columns: [square(VERDICT_COLOR[g.verdict].mark, 6.5, 3.2), { text: [{ text: S(g.label), font: 'Plex', bold: true, fontSize: 10.5 }, { text: `   ${g.devices.length}`, font: 'Mono', fontSize: 8.5, color: INK.text3 }], width: '*' }],
        margin: [0, 14, 0, 8],
      }
      if (isCard(g.verdict)) {
        // The heading stays on the page of its first card.
        const [first, ...rest] = g.devices.map((d) => device(d, m.labels.score))
        if (cardHeight(g.devices[0]) < FITS - 110) content.push({ stack: [...lead, head, first], unbreakable: true }, ...rest)
        else content.push({ stack: [...lead, head], unbreakable: true }, first, ...rest)
      } else content.push({ stack: [...lead, head], unbreakable: true }, compact(g.devices, m))
      lead = []
    }
  }
  if (m.hiddenKnown) content.push({ text: S(m.hiddenKnown), fontSize: 8.8, color: INK.text3, margin: [0, 4, 0, 0] })

  content.push(h2(m.checklist.title, m.checklist.summary))
  for (const g of m.checklist.groups) {
    content.push({ ...cap(g.label), margin: [0, 8, 0, 4] })
    content.push(
      ruled(
        g.items.map((i) => [
          {
            canvas: i.done
              ? [
                  { type: 'rect', x: 0, y: 1, w: 10, h: 10, color: INK.accent },
                  { type: 'polyline', points: [{ x: 2.4, y: 6.2 }, { x: 4.4, y: 8.1 }, { x: 8, y: 3.8 }], lineWidth: 1.2, lineColor: '#ffffff' },
                ]
              : [{ type: 'rect', x: 0.3, y: 1.3, w: 9.4, h: 9.4, lineWidth: 0.7, lineColor: INK.strong }],
          },
          { stack: [{ text: S(i.label), font: 'PlexMedium', fontSize: 9.3 }, ...(i.text ? [{ text: S(i.text), fontSize: 8.5, color: INK.text2, margin: [0, 1.5, 0, 0], lineHeight: 1.2 } as Content] : [])] },
          { text: S(i.done ? m.labels.done : m.labels.todo).toUpperCase(), font: 'Mono', bold: true, fontSize: 6.8, characterSpacing: 0.6, color: i.done ? INK.accent : INK.chkText, alignment: 'right', margin: [0, 2, 0, 0] },
        ]),
        [12, '*', 50],
      ),
    )
  }

  content.push(h2(m.steps.title))
  content.push({
    table: {
      widths: [20, '*'],
      body: m.steps.items.map((s, i) => [
        { text: String(i + 1), font: 'Mono', bold: true, fontSize: 9, color: INK.accent, fillColor: INK.accentTint, alignment: 'center', margin: [0, 3, 0, 3] },
        { text: S(s), fontSize: 9.2, color: INK.text2, lineHeight: 1.25, margin: [0, 3, 0, 0] },
      ]),
    },
    layout: {
      hLineWidth: (i, node) => (i === 0 ? 0 : i === node.table.body.length ? 0.5 : 0.5),
      hLineColor: () => INK.line,
      vLineWidth: () => 0,
      paddingLeft: (i) => (i === 0 ? 0 : 12),
      paddingRight: () => 0,
      paddingTop: () => 6,
      paddingBottom: () => 6,
    },
  })

  const doc: TDocumentDefinitions = {
    pageSize: 'A4',
    pageMargins: [50, 46, 50, 62],
    info: { title: S(`AirSafe, ${m.heading}, ${m.dateShort}`), author: 'AirSafe', creator: `AirSafe ${m.version}`, producer: 'AirSafe', subject: S(m.kicker) },
    defaultStyle: { font: 'Plex', fontSize: 9.5, color: INK.text, lineHeight: 1.3 },
    content,
    footer: (page, pages) => ({
      margin: [50, 20, 50, 0],
      stack: [
        { canvas: [{ type: 'line', x1: 0, y1: 0, x2: W, y2: 0, lineWidth: 0.5, lineColor: INK.strong }] },
        {
          columns: [
            { image: mask, height: 13, width: 8.4, margin: [0, -1, 0, 0] },
            { text: [{ text: `${S(m.labels.sentry)}, ` }, { text: 'sentry-agency.com', link: 'https://sentry-agency.com', color: INK.text }], fontSize: 7.8, color: INK.text3, width: '*', margin: [6, 1, 0, 0] },
            { text: `AirSafe ${S(m.version)}`, font: 'Mono', fontSize: 7.4, color: INK.text3, width: 'auto', margin: [0, 1.4, 16, 0] },
            { text: S(m.labels.page.replace('{p}', String(page)).replace('{n}', String(pages))), font: 'Mono', fontSize: 7.4, color: INK.text3, width: 'auto', margin: [0, 1.4, 0, 0] },
          ],
          margin: [0, 8, 0, 0],
        },
      ],
    }),
  }

  // pdfmake lays out inside a promise of its own: an error there never reaches the callback and only shows up
  // as an unhandled rejection. Catching it (with a time limit) lets the export fail with a message instead of hanging.
  const blob = await new Promise<Blob>((ok, fail) => {
    const done = () => (clearTimeout(timer), window.removeEventListener('unhandledrejection', onError))
    const onError = (e: PromiseRejectionEvent) => (e.preventDefault(), done(), fail(e.reason))
    const timer = setTimeout(() => (done(), fail(new Error('pdf timeout'))), 60_000)
    window.addEventListener('unhandledrejection', onError)
    try {
      pdfMake.createPdf(doc, undefined, fonts, vfs).getBlob((b) => (done(), ok(b)))
    } catch (e) {
      done()
      fail(e)
    }
  })
  return new Uint8Array(await blob.arrayBuffer())
}
