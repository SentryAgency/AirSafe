// Builds the exported report. One model feeds four formats: PDF (report-pdf.ts), a self-contained HTML page,
// a CSV table of the devices and a JSON file with the raw data.
import { CHECKLIST } from './checklist'
import { describe, kindLabel, RANK, title } from './display'
import { duration, hasKey, locale, t, tx, type Key } from './i18n'
import { currentCountry, GENERIC } from './kit'
import { prefs } from './prefs.svelte'
import { inlineFontFaces, logoSvg, maskDataUrl } from './report-assets'
import type { Context, Device, Lang, Level, Verdict } from './types'

export type ReportFormat = 'pdf' | 'html' | 'csv' | 'json'
export const FORMATS: ReportFormat[] = ['pdf', 'html', 'csv', 'json']

export interface ReportInput {
  ctx: Context | null
  /** Devices with the verdict the user sees (marked devices are "known"). */
  devices: Device[]
  scanned: boolean
  elapsedMs: number
  cancelled: boolean
  checks: { id: string; done: boolean }[]
  includeKnown: boolean
  maskMac: boolean
}

const pad = (n: number) => String(n).padStart(2, '0')

export function fileName(ext: ReportFormat, d = new Date()): string {
  // The name travels in an HTTP header and the backend keeps only ASCII letters, digits, '-', '_' and '.'.
  const word = t('doc.fileWord').normalize('NFD').replace(/[^A-Za-z0-9-]/g, '').toLowerCase() || 'report'
  return `airsafe-${word}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.${ext}`
}

/** Papier inks, shared by the HTML and PDF reports. Tints are the app's rgba colours flattened on white. */
export const INK = {
  text: '#211354',
  text2: '#4d4270',
  text3: '#6e6490',
  line: '#e4e3ea',
  strong: '#bcb8cc',
  paper: '#f7f4ee',
  accent: '#5c38a3',
  accentTint: '#f5f2fa',
  sus: '#e0654e',
  susText: '#b5412b',
  susTint: '#fcf0ed',
  chk: '#d6a663',
  chkText: '#87561a',
  chkTint: '#fbf6ee',
  faint: '#b9b4c8',
} as const

export const VERDICT_COLOR: Record<Verdict, { mark: string; text: string; tint: string }> = {
  suspect: { mark: INK.sus, text: INK.susText, tint: INK.susTint },
  check: { mark: INK.chk, text: INK.chkText, tint: INK.chkTint },
  known: { mark: INK.accent, text: INK.accent, tint: INK.accentTint },
  unknown: { mark: INK.faint, text: INK.text3, tint: '#f6f5f9' },
}
/** Finding marks by level: sanguine, bistre, a faint encre, gravure. */
export const LEVEL_COLOR: Record<Level, string> = { strong: INK.sus, medium: INK.chk, weak: INK.faint, reassuring: INK.accent }
const LEVEL_KEY: Record<Level, Key> = { strong: 'doc.lvlStrong', medium: 'doc.lvlMedium', weak: 'doc.lvlWeak', reassuring: 'doc.lvlReassuring' }

const ORDER: Verdict[] = ['suspect', 'check', 'unknown', 'known']
const GROUP: Record<Verdict, Key> = { suspect: 'f.suspect', check: 'f.check', unknown: 'doc.grpUnknown', known: 'f.known' }
/** The report is read by people who never saw the app, so "No signature" becomes "Not recognised". */
const verdictText = (v: Verdict) => t(v === 'unknown' ? 'doc.vUnknown' : (`v.${v}` as Key))

export interface DeviceView {
  title: string
  sub: string
  verdict: Verdict
  verdictLabel: string
  /** Shown for devices that need attention. */
  score: number | null
  rows: [string, string][]
  /** Short fields for the compact table of identified and unrecognised devices. */
  source: string
  addr: string
  evidence: { level: Level; text: string; detail: string | null }[]
}

/** Suspect and to-check devices get a full card; the others fit in a compact table. */
export const isCard = (v: Verdict) => v === 'suspect' || v === 'check'

export interface ReportModel {
  lang: Lang
  version: string
  dateLong: string
  dateShort: string
  heading: string
  kicker: string
  generated: string
  alert: { tone: Verdict | 'none'; title: string; text: string }
  stats: { verdict: Verdict; n: number; label: string }[]
  meta: [string, string][]
  groups: { verdict: Verdict; label: string; devices: DeviceView[] }[]
  hiddenKnown: string
  legend: { label: string; levels: { level: Level; label: string }[] }
  checklist: { title: string; summary: string; groups: { label: string; items: { label: string; text: string; done: boolean }[] }[] }
  steps: { title: string; items: string[] }
  labels: { devices: string; findings: string; score: string; done: string; todo: string; undox: string; print: string; by: string; page: string; device: string; source: string; addr: string }
}

const mac = (d: Device, mask: boolean) => (d.mac ? (mask ? t('doc.masked') : d.mac) : '')

function network(c: Context | null): string {
  if (!c?.net) return t('doc.noNetwork')
  const n = c.net
  return [n.ssid ?? n.name, `${n.ip}/${n.prefix}`, n.gateway ? t('net.gateway', { g: n.gateway }) : ''].filter(Boolean).join(', ')
}

function deviceView(d: Device, mask: boolean): DeviceView {
  const source = t(d.source === 'lan' ? 'src.lan' : d.source === 'ble' ? 'src.ble' : 'src.wifi')
  const rows: [Key, string][] = [
    ['det.source', source],
    ['det.ip', d.ip ?? ''],
    ['det.mac', mac(d, mask) + (d.mac && d.macRandom && !mask ? ` (${t('det.private')})` : '')],
    ['det.ports', d.ports.join(', ')],
    ['det.signal', d.rssi != null ? `${d.rssi} dBm` : ''],
  ]
  return {
    title: title(d),
    sub: [describe(d), kindLabel(d.kind)].filter((x, i, a) => x && a.indexOf(x) === i).join(', '),
    verdict: d.verdict,
    verdictLabel: verdictText(d.verdict),
    score: d.verdict === 'suspect' || d.verdict === 'check' ? Math.max(0, Math.min(100, Math.round(d.score))) : null,
    rows: rows.filter((r) => r[1]).map(([k, v]) => [t(k), v]),
    source,
    addr: d.ip ?? mac(d, mask),
    evidence: d.evidence.map((e) => ({ level: e.level, text: tx(e.text), detail: e.detail })),
  }
}

/** Last step of the reports: what the law of the chosen country says, then how to file a complaint. */
function lawStep(): string {
  const cc = currentCountry()
  const pick = (kind: string) => [`kit.${kind}.${cc}`, `kit.${kind}.${GENERIC}`].find(hasKey)
  const parts = [pick('law'), pick('file')].filter((k): k is Key => !!k).map((k) => t(k))
  return parts.length ? parts.join(' ') : t('found.3')
}

export function buildModel(r: ReportInput, now = new Date()): ReportModel {
  const lang = prefs.lang
  const loc = locale(lang)
  const dateLong = now.toLocaleString(loc, { dateStyle: 'long', timeStyle: 'short' })
  const dateShort = now.toLocaleDateString(loc, { dateStyle: 'long' })
  const count = (v: Verdict) => r.devices.filter((d) => d.verdict === v).length
  const hidden = r.includeKnown ? 0 : count('known')
  const groups = ORDER.filter((v) => v !== 'known' || r.includeKnown)
    .map((v) => ({
      verdict: v,
      label: t(GROUP[v]),
      devices: r.devices
        .filter((d) => d.verdict === v)
        .sort((a, b) => b.score - a.score || title(a).localeCompare(title(b)))
        .map((d) => deviceView(d, r.maskMac)),
    }))
    .filter((g) => g.devices.length)

  const sus = count('suspect')
  const chk = count('check')
  // Devices found by a Wi-Fi refresh or a scan still running count even without a finished scan.
  const alert: ReportModel['alert'] = !r.scanned && !r.devices.length
    ? { tone: 'none', title: t('doc.alertNone'), text: t('doc.alertNoneText') }
    : sus
      ? { tone: 'suspect', title: t('doc.alertSuspect', { n: sus }), text: t('doc.alertSuspectText', { n: sus, s: t('found.title') }) }
      : chk
        ? { tone: 'check', title: t('doc.alertCheck', { n: chk }), text: t('doc.alertCheckText', { n: chk }) }
        : { tone: 'known', title: t('doc.alertClear'), text: t('doc.alertClearText') }

  const done = r.checks.filter((c) => c.done).length
  const isDone = (id: string) => !!r.checks.find((x) => x.id === id)?.done
  const ckGroups = (['tests', 'g1', 'g2'] as const).map((g) => ({
    label: t(g === 'tests' ? 'doc.tests' : g === 'g1' ? 'ck.g1' : 'ck.g2'),
    items: CHECKLIST.filter((c) => c.group === g).map((c) => ({ label: t(c.key), text: c.text ? t(c.text) : '', done: isDone(c.id) })),
  }))
  const scan = !r.scanned ? t(r.devices.length ? 'doc.scanPartial' : 'doc.noScan') : t(r.cancelled ? 'doc.scanStopped' : 'doc.scanDone', { d: duration(r.elapsedMs) })

  return {
    lang,
    version: r.ctx?.version ?? __APP_VERSION__,
    dateLong,
    dateShort,
    heading: t('doc.heading'),
    kicker: t('doc.kicker'),
    generated: t('doc.generated', { d: dateLong, v: r.ctx?.version ?? __APP_VERSION__ }),
    alert,
    stats: [
      { verdict: 'suspect', n: sus, label: t('stat.suspect', { n: sus }) },
      { verdict: 'check', n: chk, label: t('stat.check') },
      { verdict: 'known', n: count('known'), label: t('stat.known', { n: count('known') }) },
      { verdict: 'unknown', n: count('unknown'), label: t('doc.statUnknown', { n: count('unknown') }) },
    ],
    meta: [
      [t('doc.network'), network(r.ctx)],
      [t('doc.scan'), scan],
      [t('doc.date'), dateLong],
    ],
    groups,
    hiddenKnown: hidden ? t('doc.hiddenKnown', { n: hidden }) : '',
    legend: { label: t('doc.legend'), levels: (['strong', 'medium', 'weak', 'reassuring'] as Level[]).map((l) => ({ level: l, label: t(LEVEL_KEY[l]) })) },
    checklist: { title: t('doc.checklist'), summary: t('doc.checked', { n: done, t: r.checks.length }), groups: ckGroups },
    steps: { title: t('found.title'), items: [t('found.1'), t('doc.step2'), lawStep()] },
    labels: {
      devices: t('doc.devices'),
      findings: t('det.evidence'),
      score: t('doc.score'),
      done: t('doc.yes'),
      todo: t('doc.no'),
      undox: t('doc.undox'),
      print: t('doc.printSave'),
      by: t('tb.by'),
      device: t('csv.device'),
      source: t('det.source'),
      addr: t('doc.addr'),
      // "Page {p} sur {n}": the PDF fills in the numbers on each page.
      page: t('doc.page'),
    },
  }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

function deviceHtml(d: DeviceView): string {
  const c = VERDICT_COLOR[d.verdict]
  const score =
    d.score != null
      ? `<div class="score"><span>${esc(t('doc.score'))}</span><i><b style="width:${d.score}%;background:${c.mark}"></b></i><span class="mono">${d.score} / 100</span></div>`
      : ''
  const ev = d.evidence
    .map((e) => `<li><i style="background:${LEVEL_COLOR[e.level]}"></i><div>${esc(e.text)}${e.detail ? `<code>${esc(e.detail)}</code>` : ''}</div></li>`)
    .join('')
  return `<article class="dev" style="--mark:${c.mark};--vtext:${c.text};--vtint:${c.tint}">
<header><div><h3>${esc(d.title)}</h3><p>${esc(d.sub)}</p></div><span class="pill">${esc(d.verdictLabel)}</span></header>
${score}
<dl>${d.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${ev ? `<ul class="ev">${ev}</ul>` : ''}</article>`
}

/** Identified and unrecognised devices: one table row each. */
function compactHtml(list: DeviceView[], m: ReportModel): string {
  const rows = list
    .map(
      (d) =>
        `<tr><td><b>${esc(d.title)}</b><span>${esc(d.sub)}</span>${d.verdict === 'unknown' ? d.evidence.map((e) => `<em>${esc(e.text)}</em>`).join('') : ''}</td><td>${esc(d.source)}</td><td class="mono">${esc(d.addr)}</td></tr>`,
    )
    .join('')
  return `<table class="list"><thead><tr><th>${esc(m.labels.device)}</th><th>${esc(m.labels.source)}</th><th>${esc(m.labels.addr)}</th></tr></thead><tbody>${rows}</tbody></table>`
}

const CHECK_SVG = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.3l2.3 2.2 4.7-5" fill="none" stroke="#fff" stroke-width="1.6"/></svg>'

export async function buildHtml(r: ReportInput): Promise<string> {
  const m = buildModel(r)
  // The cyrillic subsets are inlined only when needed: a Russian report, or a device name in cyrillic.
  const cyrillic = m.lang === 'ru' || /[\u0400-\u04ff]/.test(JSON.stringify(m))
  const [fonts, mask] = await Promise.all([inlineFontFaces(cyrillic), maskDataUrl()])
  const a = m.alert
  const ac = a.tone === 'none' ? { mark: INK.strong, text: INK.text, tint: INK.paper } : VERDICT_COLOR[a.tone]
  const logo = logoSvg.replace('<svg ', '<svg class="logo" aria-hidden="true" ').replace(/ width="\d+" height="\d+"/, '')

  const groups = m.groups
    .map((g) => `<h3 class="grp" style="--mark:${VERDICT_COLOR[g.verdict].mark}"><i></i>${esc(g.label)}<span>${g.devices.length}</span></h3>${isCard(g.verdict) ? g.devices.map(deviceHtml).join('') : compactHtml(g.devices, m)}`)
    .join('')
  const legend = `<p class="legend"><span>${esc(m.legend.label)}</span>${m.legend.levels.map((l) => `<span><i style="background:${LEVEL_COLOR[l.level]}"></i>${esc(l.label)}</span>`).join('')}</p>`
  const checklist = m.checklist.groups
    .map(
      (g) => `<h4>${esc(g.label)}</h4><ul class="ck">${g.items
        .map((i) => `<li class="${i.done ? 'ok' : ''}"><span class="box">${i.done ? CHECK_SVG : ''}</span><div><b>${esc(i.label)}</b>${i.text ? `<p>${esc(i.text)}</p>` : ''}</div><em>${esc(i.done ? m.labels.done : m.labels.todo)}</em></li>`)
        .join('')}</ul>`,
    )
    .join('')

  return `<!doctype html>
<html lang="${m.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AirSafe, ${esc(m.heading)}, ${esc(m.dateShort)}</title>
<style>
${fonts}
*{box-sizing:border-box}
html{background:${INK.paper}}
body{margin:0;color:${INK.text};font:14px/1.55 'IBM Plex Sans','Segoe UI',system-ui,sans-serif;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.sheet{max-width:860px;margin:32px auto;background:#fff;border:1px solid ${INK.line};padding:48px 56px 36px}
.mono,code,dd{font-family:'IBM Plex Mono',Consolas,monospace}
.cap{font:500 10.5px/1.4 'IBM Plex Mono',Consolas,monospace;letter-spacing:.12em;text-transform:uppercase;color:${INK.text3}}
.top{display:flex;align-items:center;gap:14px;padding-bottom:18px;border-bottom:1px solid ${INK.strong}}
.logo{width:40px;height:40px;flex:none}
.brand b{display:block;font-size:18px;font-weight:600;line-height:1.1}
.top .right{margin-left:auto;text-align:right}
.top .right div:last-child{font-size:13px;color:${INK.text2};margin-top:2px}
.print{margin-left:16px;height:34px;padding:0 14px;border:1px solid ${INK.strong};background:#fff;color:${INK.text};font:500 13px 'IBM Plex Sans',sans-serif;cursor:pointer}
.print:hover{border-color:${INK.text3}}
h1{margin:30px 0 4px;font:500 46px/1.05 'Cormorant Garamond',Georgia,serif;letter-spacing:-.01em}
.gen{margin:0;color:${INK.text3};font-size:13px}
.alert{display:flex;margin:26px 0 0;background:${ac.tint}}
.alert i{flex:none;width:4px;background:${ac.mark}}
.alert div{padding:16px 20px}
.alert b{display:block;font-size:18px;font-weight:600;color:${ac.text};line-height:1.3}
.alert p{margin:4px 0 0;color:${INK.text2}}
.stats{display:grid;grid-template-columns:repeat(4,1fr);margin:22px 0 0;border-top:1px solid ${INK.strong};border-bottom:1px solid ${INK.line}}
.stats div{padding:12px 16px;border-left:1px solid ${INK.line};font-size:12.5px;color:${INK.text2}}
.stats div:first-child{padding-left:0;border-left:0}
.stats b{display:block;font-size:28px;font-weight:500;line-height:1.2}
.meta{display:grid;grid-template-columns:130px 1fr;margin:22px 0 0;font-size:13.5px}
.meta dt,.meta dd{margin:0;padding:8px 0;border-bottom:1px solid ${INK.line}}
.meta dt{color:${INK.text3}}
.meta dd{font-family:inherit}
h2{display:flex;align-items:baseline;gap:12px;margin:44px 0 0;padding-bottom:10px;border-bottom:1px solid ${INK.strong};font-size:20px;font-weight:600;line-height:1.2}
h2 small{font-size:13px;font-weight:400;color:${INK.text3}}
.legend{display:flex;flex-wrap:wrap;gap:6px 18px;margin:12px 0 0;font-size:12px;color:${INK.text3}}
.legend span:first-child{font:500 10.5px/1.7 'IBM Plex Mono',monospace;letter-spacing:.12em;text-transform:uppercase}
.legend i,.ev li>i{display:inline-block;width:7px;height:7px;margin-right:7px;vertical-align:1px}
.grp{display:flex;align-items:center;gap:10px;margin:28px 0 12px;font-size:15px;font-weight:600}
.grp i{width:9px;height:9px;background:var(--mark)}
.grp span{font:500 12px 'IBM Plex Mono',monospace;color:${INK.text3}}
.dev{position:relative;margin:0 0 12px;padding:18px 20px 16px 24px;border:1px solid ${INK.line};break-inside:avoid}
.dev::before{content:'';position:absolute;left:-1px;top:-1px;bottom:-1px;width:4px;background:var(--mark)}
.dev header{display:flex;align-items:flex-start;gap:16px}
.dev header div{flex:1;min-width:0}
.dev h3{margin:0;font-size:16px;font-weight:600;line-height:1.3}
.dev header p{margin:2px 0 0;color:${INK.text2};font-size:13px}
.pill{flex:none;padding:4px 8px;border:1px solid currentColor;background:var(--vtint);color:var(--vtext);font:500 10.5px/1 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase}
.score{display:flex;align-items:center;gap:12px;margin:14px 0 0;font-size:12.5px;color:${INK.text3}}
.score i{flex:0 0 160px;height:4px;background:${INK.line}}
.score b{display:block;height:100%}
.score .mono{color:${INK.text};font-size:12.5px}
.dev dl{display:grid;grid-template-columns:120px 1fr;margin:14px 0 0;font-size:13px}
.dev dt,.dev dd{margin:0;padding:5px 0;border-top:1px solid ${INK.line}}
.dev dt{color:${INK.text3}}
.dev dd{font-size:12.5px;overflow-wrap:anywhere}
.ev{list-style:none;margin:14px 0 0;padding:12px 0 0;border-top:1px solid ${INK.strong}}
.ev li{display:flex;align-items:baseline;padding:4px 0;font-size:13.5px}
.ev li>i{flex:none}
code{display:block;margin-top:1px;font-size:12px;color:${INK.text3};overflow-wrap:anywhere}
.list{width:100%;border-collapse:collapse;font-size:13px}
.list th{padding:0 12px 6px 0;border-bottom:1px solid ${INK.strong};text-align:left;font:500 10.5px/1.4 'IBM Plex Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:${INK.text3}}
.list td{padding:8px 12px 8px 0;border-bottom:1px solid ${INK.line};vertical-align:top;color:${INK.text2}}
.list td:first-child{width:55%}
.list td:last-child{padding-right:0;color:${INK.text};font-size:12.5px;white-space:nowrap}
.list b{display:block;font-weight:500;color:${INK.text}}
.list span{display:block;font-size:12.5px}
.list em{display:block;font-style:normal;font-size:12px;color:${INK.text3}}
.list tr{break-inside:avoid}
.hidden{margin:14px 0 0;color:${INK.text3};font-size:13px}
h4{margin:22px 0 6px;font:500 10.5px/1.4 'IBM Plex Mono',monospace;letter-spacing:.12em;text-transform:uppercase;color:${INK.text3}}
.ck{list-style:none;margin:0;padding:0;border-top:1px solid ${INK.line}}
.ck li{display:flex;align-items:flex-start;gap:14px;padding:10px 0;border-bottom:1px solid ${INK.line}}
.ck .box{flex:none;width:16px;height:16px;margin-top:2px;border:1px solid ${INK.strong};display:grid;place-items:center}
.ck .ok .box{background:${INK.accent};border-color:${INK.accent}}
.ck .box svg{width:12px;height:12px}
.ck li div{flex:1}
.ck b{font-weight:500}
.ck p{margin:2px 0 0;color:${INK.text2};font-size:13px}
.ck em{flex:none;font:normal 500 11px/1.9 'IBM Plex Mono',monospace;letter-spacing:.06em;text-transform:uppercase;color:${INK.chkText}}
.ck .ok em{color:${INK.accent}}
.steps{list-style:none;counter-reset:s;margin:16px 0 0;padding:0}
.steps li{counter-increment:s;display:flex;gap:16px;padding:10px 0;border-bottom:1px solid ${INK.line};color:${INK.text2}}
.steps li::before{content:counter(s);flex:none;width:26px;height:26px;display:grid;place-items:center;background:${INK.accentTint};color:${INK.accent};font:500 13px 'IBM Plex Mono',monospace}
footer.foot{display:flex;align-items:center;gap:12px;margin-top:48px;padding-top:14px;border-top:1px solid ${INK.strong};font-size:12px;color:${INK.text3}}
footer.foot img{height:22px}
footer.foot a{color:${INK.text};text-decoration:none;border-bottom:1px solid ${INK.strong}}
footer.foot .v{margin-left:auto;font-family:'IBM Plex Mono',monospace}
@page{size:A4;margin:14mm 14mm 16mm}
@media print{html{background:#fff}.sheet{margin:0;border:0;padding:0;max-width:none}.print{display:none}h2{break-after:avoid}.grp{break-after:avoid}}
@media (max-width:640px){.sheet{margin:0;border:0;padding:28px 20px}.stats{grid-template-columns:repeat(2,1fr)}.stats div:nth-child(3){padding-left:0;border-left:0}.meta,.dev dl{grid-template-columns:100px 1fr}}
</style></head><body><div class="sheet">
<div class="top">${logo}<div class="brand"><b>AirSafe</b><span class="cap">${esc(m.labels.by)}</span></div>
<div class="right"><div class="cap">${esc(m.kicker)}</div><div>${esc(m.dateShort)}</div></div>
<button class="print" type="button" onclick="print()">${esc(m.labels.print)}</button></div>
<h1>${esc(m.heading)}</h1>
<p class="gen">${esc(m.generated)}</p>
<div class="alert"><i></i><div><b>${esc(a.title)}</b><p>${esc(a.text)}</p></div></div>
<div class="stats">${m.stats.map((s) => `<div><b style="color:${s.n && (s.verdict === 'suspect' || s.verdict === 'check') ? VERDICT_COLOR[s.verdict].text : INK.text}">${s.n}</b>${esc(s.label)}</div>`).join('')}</div>
<dl class="meta">${m.meta.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
${m.groups.length ? `<h2>${esc(m.labels.devices)}</h2>${legend}${groups}` : ''}
${m.hiddenKnown ? `<p class="hidden">${esc(m.hiddenKnown)}</p>` : ''}
<h2>${esc(m.checklist.title)} <small>${esc(m.checklist.summary)}</small></h2>
${checklist}
<h2>${esc(m.steps.title)}</h2>
<ol class="steps">${m.steps.items.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
<footer class="foot"><img src="${mask}" alt=""><span>${esc(m.labels.undox)}, <a href="https://undoxgroup.com">undoxgroup.com</a></span><span class="v">AirSafe ${esc(m.version)}</span></footer>
</div></body></html>`
}

/** Spreadsheet cell. Text that a spreadsheet would read as a formula (device names come from the network) is prefixed with an apostrophe. */
function cell(v: string | number | null | undefined, sep: string, text = true): string {
  let s = v == null ? '' : String(v)
  if (text && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return s.includes(sep) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function buildCsv(r: ReportInput): string {
  // Where the decimal separator is a comma, Excel expects semicolons; the BOM makes it read UTF-8.
  const sep = prefs.lang === 'en' ? ',' : ';'
  const head: Key[] = ['csv.verdict', 'csv.device', 'csv.kind', 'det.source', 'csv.vendor', 'csv.name', 'det.ip', 'det.mac', 'csv.private', 'csv.signal', 'det.ports', 'csv.score', 'csv.evidence']
  const rows = r.devices
    .filter((d) => r.includeKnown || d.verdict !== 'known')
    .sort((a, b) => RANK[b.verdict] - RANK[a.verdict] || b.score - a.score || title(a).localeCompare(title(b)))
    .map((d) =>
      [
        cell(verdictText(d.verdict), sep),
        cell(title(d), sep),
        cell(kindLabel(d.kind), sep),
        cell(t(d.source === 'lan' ? 'src.lan' : d.source === 'ble' ? 'src.ble' : 'src.wifi'), sep),
        cell(d.vendor, sep),
        cell(d.name, sep),
        cell(d.ip, sep, false),
        cell(d.mac ? (r.maskMac ? t('doc.masked') : d.mac) : '', sep),
        cell(d.mac ? t(d.macRandom ? 'csv.yes' : 'csv.no') : '', sep),
        cell(d.rssi, sep, false),
        cell(d.ports.join(' '), sep, false),
        cell(Math.round(d.score), sep, false),
        cell(d.evidence.map((e) => tx(e.text) + (e.detail ? ` (${e.detail})` : '')).join(' | '), sep),
      ].join(sep),
    )
  return `﻿${[head.map((k) => cell(t(k), sep)).join(sep), ...rows].join('\r\n')}\r\n`
}

export function buildJson(r: ReportInput): string {
  let masked = 0
  const devices = r.devices
    .filter((d) => r.includeKnown || d.verdict !== 'known')
    .map((d) => ({
      // A masked id keeps its prefix (ble:, wifi:) and gets a number, so ids stay unique.
      id: r.maskMac && d.mac && d.id.includes(d.mac) ? d.id.replace(d.mac, `masked-${++masked}`) : d.id,
      source: d.source,
      kind: d.kind,
      verdict: d.verdict,
      score: d.score,
      title: title(d),
      name: d.name,
      vendor: d.vendor,
      ip: d.ip,
      mac: r.maskMac ? null : d.mac,
      macRandom: d.macRandom,
      rssi: d.rssi,
      ports: d.ports,
      evidence: d.evidence.map((e) => ({ level: e.level, text: tx(e.text), detail: e.detail })),
    }))
  return JSON.stringify(
    {
      app: 'AirSafe',
      version: r.ctx?.version ?? null,
      generatedAt: new Date().toISOString(),
      lang: prefs.lang,
      network: r.ctx?.net ? { ssid: r.ctx.net.ssid, ip: r.ctx.net.ip, prefix: r.ctx.net.prefix, gateway: r.ctx.net.gateway } : null,
      scan: r.scanned ? { elapsedMs: r.elapsedMs, cancelled: r.cancelled } : null,
      devices,
      checklist: CHECKLIST.map((c) => ({ id: c.id, label: t(c.key), done: !!r.checks.find((x) => x.id === c.id)?.done })),
    },
    null,
    2,
  )
}
