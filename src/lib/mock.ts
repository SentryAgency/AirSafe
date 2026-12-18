// Simulated backend for running the UI in a plain browser. Loaded lazily by api.ts only outside Tauri.
import type { Context, Device, Evidence, Lane, Level, Progress, ScanOptions, Txt, WifiState } from './types'
import { EV } from './types'

type Dev = Device & { security?: string }
type Cb = (payload: unknown) => void

const subs = new Map<string, Set<Cb>>()
const emit = (ev: string, p: unknown) => subs.get(ev)?.forEach((cb) => cb(structuredClone(p)))

let wifiState: WifiState = 'location-denied'
let timers: number[] = []
let locTimer = 0
let startedAt = 0
const known = new Map<string, Dev>()

const ctx = (): Context => ({
  version: __APP_VERSION__,
  os: 'windows',
  portable: false,
  net: { name: 'Wi-Fi', index: 12, kind: 'wifi', ip: '192.168.1.24', prefix: 24, gateway: '192.168.1.254', ssid: 'Freebox-7A3C2' },
  netError: null,
  hosts: 254,
  truncated: false,
  ble: 'ready',
  bleAdapter: 'Intel Wireless Bluetooth',
  wifi: wifiState,
})

const T = (k: string, p?: Record<string, string>): Txt => (p ? { k, p } : { k })
const E = (level: Level, k: string, detail: string | null = null): Evidence => ({ level, text: T(k), detail })

function dev(p: Partial<Dev> & Pick<Dev, 'id' | 'source' | 'kind' | 'verdict'>): Dev {
  const now = Date.now()
  return {
    score: 0, label: null, name: null, vendor: null, ip: null, mac: null, macRandom: false, rssi: null, ports: [],
    evidence: [], web: null, gateway: false, thisDevice: false, connected: false, pending: false,
    firstSeen: now, lastSeen: now, ...p,
  }
}

// [delay in ms, device]. Some LAN devices first appear as pending, then get their verdict.
function script(): [number, Dev][] {
  const cam = dev({
    id: 'lan:192.168.1.37', source: 'lan', kind: 'camera', verdict: 'suspect', score: 92,
    label: T('l.likely_camera'), vendor: 'Hangzhou Hikvision Digital Technology',
    ip: '192.168.1.37', mac: '04:03:12:5A:7F:10', ports: [80, 554, 8000], web: 'http://192.168.1.37',
    evidence: [
      E('strong', 'r.cam_rtsp', 'RTSP/1.0 401 Unauthorized'),
      E('strong', 'r.onvif_nvt', 'NetworkVideoTransmitter'),
      E('medium', 'r.vendor_cam'),
      E('medium', 'r.port_hik'),
    ],
  })
  const plug = dev({
    id: 'lan:192.168.1.41', source: 'lan', kind: 'iot', verdict: 'known', score: 8,
    label: T('l.tuya'), vendor: 'Espressif', ip: '192.168.1.41', mac: 'A4:CF:12:9E:30:5B', ports: [6668],
    evidence: [E('weak', 'r.port_tuya', 'tuya-local 3.3')],
  })
  const tag = dev({
    id: 'ble:7C:4A:91:0E:22:D8', source: 'ble', kind: 'tracker', verdict: 'check', score: 60,
    label: T('l.airtag'), name: 'AirTag', vendor: 'Apple',
    mac: '7C:4A:91:0E:22:D8', macRandom: true, rssi: -61, firstSeen: Date.now() - 14 * 60_000,
    evidence: [
      E('strong', 'r.airtag_sep', 'Find My, status 0x10'),
    ],
  })
  const tuya = dev({
    id: 'ble:DC:23:4E:8A:01:7F', source: 'ble', kind: 'iot', verdict: 'check', score: 45,
    label: T('l.tuya'), vendor: 'Tuya', mac: 'DC:23:4E:8A:01:7F', rssi: -74,
    evidence: [E('medium', 'r.tuya', 'service 0xFD50')],
  })
  return [
    [300, dev({ id: 'lan:192.168.1.254', source: 'lan', kind: 'router', verdict: 'known', name: 'Freebox', vendor: 'Freebox SAS', ip: '192.168.1.254', mac: 'F4:CA:E5:11:7A:3C', ports: [80, 443], web: 'http://192.168.1.254', gateway: true, evidence: [E('reassuring', 'r.gateway')] })],
    [500, dev({ id: 'lan:192.168.1.24', source: 'lan', kind: 'this-device', verdict: 'known', name: 'DESKTOP-4K7Q2', vendor: 'Intel', ip: '192.168.1.24', mac: '9C:B6:D0:4A:18:E2', thisDevice: true })],
    [800, dev({ id: 'wifi:F4:CA:E5:11:7A:3C', source: 'wifi', kind: 'router', verdict: 'known', name: 'Freebox-7A3C2', vendor: 'Freebox SAS', mac: 'F4:CA:E5:11:7A:3C', rssi: -39, connected: true, security: 'WPA3' })],
    [1000, dev({ id: 'wifi:C8:47:8C:3A:91:0C', source: 'wifi', kind: 'camera', verdict: 'suspect', score: 80, name: 'IPC-8F21A3', mac: 'C8:47:8C:3A:91:0C', rssi: -58, security: 'Open', evidence: [E('strong', 'r.ssid_cam', 'IPC-XXXXXX'), E('weak', 'r.open_wifi')] })],
    [1200, dev({ id: 'wifi:48:3F:DA:0B:22:71', source: 'wifi', kind: 'camera', verdict: 'check', score: 40, name: 'MV-3B9C20', mac: '48:3F:DA:0B:22:71', rssi: -81, security: 'WPA2', evidence: [E('medium', 'r.ssid_cam_setup', 'MV-')] })],
    [1500, dev({ id: 'wifi:DA:12:65:6B:40:8E', source: 'wifi', kind: 'printer', verdict: 'known', name: 'DIRECT-6B-HP OfficeJet 8020', vendor: 'HP', mac: 'DA:12:65:6B:40:8E', rssi: -71, security: 'WPA2', evidence: [E('reassuring', 'r.ssid_printer')] })],
    [1700, dev({ id: 'wifi:3C:58:5D:2E:91:F0', source: 'wifi', kind: 'router', verdict: 'known', name: 'Livebox-91F0', vendor: 'Orange', mac: '3C:58:5D:2E:91:F0', rssi: -84, security: 'WPA2', evidence: [E('reassuring', 'r.ssid_box')] })],
    [1900, dev({ id: 'wifi:0A:1B:6C:44:D2:19', source: 'wifi', kind: 'unknown', verdict: 'unknown', mac: '0A:1B:6C:44:D2:19', macRandom: true, rssi: -86, security: 'WPA2', evidence: [E('weak', 'r.hidden_ssid')] })],
    [2200, dev({ id: 'ble:5E:90:3A:C1:77:04', source: 'ble', kind: 'phone', verdict: 'known', name: 'iPhone', vendor: 'Apple', mac: '5E:90:3A:C1:77:04', macRandom: true, rssi: -41, evidence: [E('reassuring', 'r.apple_nearby')] })],
    [2600, { ...cam, verdict: 'unknown', pending: true, evidence: [], label: null, ports: [80] }],
    [3100, dev({ id: 'lan:192.168.1.12', source: 'lan', kind: 'phone', verdict: 'known', ip: '192.168.1.12', mac: '6E:21:B7:03:9A:44', macRandom: true, evidence: [E('reassuring', 'r.mac_private')] })],
    [3600, tuya],
    [4200, tag],
    [4800, { ...plug, verdict: 'unknown', pending: true, evidence: [] }],
    [5300, dev({ id: 'ble:E1:0B:72:5C:9D:33', source: 'ble', kind: 'audio', verdict: 'known', name: 'Galaxy Buds2', vendor: 'Samsung', mac: 'E1:0B:72:5C:9D:33', rssi: -63, evidence: [E('reassuring', 'r.audio')] })],
    [6000, { ...cam, pending: true, evidence: cam.evidence.slice(0, 2) }],
    [6600, dev({ id: 'lan:192.168.1.30', source: 'lan', kind: 'tv', verdict: 'known', vendor: 'Samsung Electronics', ip: '192.168.1.30', mac: '8C:79:F5:2B:60:1D', ports: [7000, 8001, 8008], web: null, evidence: [E('reassuring', 'r.mdns_airplay', '_airplay._tcp, _googlecast._tcp')] })],
    [7400, dev({ id: 'ble:42:D7:0F:88:15:6A', source: 'ble', kind: 'unknown', verdict: 'unknown', mac: '42:D7:0F:88:15:6A', macRandom: true, rssi: -88, evidence: [E('weak', 'r.mac_private')] })],
    [8600, cam],
    [10200, plug],
  ]
}

function progress(lane: Lane, done: number, total: number, label: Txt | null, finished = false, error: string | null = null) {
  emit(EV.progress, { lane, done, total, label, finished, error } satisfies Progress)
}

function push(d: Dev) {
  const prev = known.get(d.id)
  const now = Date.now()
  const next = { ...d, firstSeen: prev?.firstSeen ?? d.firstSeen, lastSeen: now }
  known.set(d.id, next)
  emit(EV.device, next)
}

const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms))

function startScan(opts: ScanOptions) {
  timers.forEach(clearTimeout)
  timers = []
  known.clear()
  startedAt = Date.now()
  const lanes: Lane[] = (['lan', 'ble', 'wifi'] as Lane[]).filter((l) => opts[l])
  for (const [ms, d] of script()) if (opts[d.source] && (d.source !== 'wifi' || wifiState === 'ready')) later(ms, () => push(d))

  if (opts.lan) {
    for (let i = 0; i <= 22; i++) {
      const done = Math.min(254, Math.round((i / 22) * 254))
      const host = 1 + ((done * 7) % 253)
      later(i * 500, () => progress('lan', done, 254, i < 22 ? T('p.examining', { ip: `192.168.1.${host}` }) : null, i === 22))
    }
  }
  if (opts.ble) {
    const total = opts.bleSeconds
    for (let i = 0; i <= 12; i++) later(i * 1000, () => progress('ble', Math.round((i / 12) * total), total, null, i === 12))
  }
  if (opts.wifi) {
    if (wifiState !== 'ready') later(200, () => progress('wifi', 0, 0, null, true, 'location-denied'))
    else for (let i = 0; i <= 4; i++) later(i * 600, () => progress('wifi', i, 4, null, i === 4))
  }
  const end = lanes.length ? 12_200 : 100
  later(end, () => emit(EV.done, { elapsedMs: Date.now() - startedAt, cancelled: false }))
}

function locate(id: string | null) {
  clearInterval(locTimer)
  if (!id) return
  let step = 0
  locTimer = window.setInterval(() => {
    const d = known.get(id)
    if (!d || d.rssi == null) return
    step++
    // Slow approach with noise, as if the user walks towards the device.
    const target = -46 - 4 * Math.sin(step / 9)
    const base = d.rssi + (target - d.rssi) * 0.08
    push({ ...d, rssi: Math.round(base + (Math.random() - 0.5) * 6) })
  }, 700)
}

function refreshWifi() {
  if (wifiState !== 'ready') {
    progress('wifi', 0, 0, null, true, 'location-denied')
    return
  }
  for (let i = 0; i <= 3; i++) {
    later(i * 450, () => {
      if (i === 3) {
        for (const d of known.values()) if (d.source === 'wifi') push({ ...d, rssi: (d.rssi ?? -80) + Math.round((Math.random() - 0.5) * 6) })
        if (![...known.values()].some((d) => d.source === 'wifi')) for (const [, d] of script()) if (d.source === 'wifi') push(d)
      }
      progress('wifi', i, 3, null, i === 3)
    })
  }
}

export const mock = {
  async listen(event: string, cb: Cb) {
    if (!subs.has(event)) subs.set(event, new Set())
    subs.get(event)!.add(cb)
    return () => subs.get(event)?.delete(cb)
  },
  async invokeRaw(cmd: string, body: Uint8Array, headers: Record<string, string>): Promise<unknown> {
    if (cmd !== 'save_report_bytes') throw new Error(`unknown command ${cmd}`)
    const name = headers['x-report-name'] ?? ''
    if (!/^[\x20-\x7e]+\.pdf$/.test(name)) throw new Error('invalid name')
    ;(window as unknown as Record<string, unknown>).__airsafeReport = body
    return `C:\\Users\\Voyageur\\Documents\\AirSafe\\${name}`
  },
  async invoke(cmd: string, args: Record<string, unknown> = {}): Promise<unknown> {
    await new Promise((r) => setTimeout(r, 40))
    switch (cmd) {
      case 'context':
        return ctx()
      case 'start_scan':
        return startScan(args.opts as ScanOptions)
      case 'cancel_scan':
        timers.forEach(clearTimeout)
        timers = []
        emit(EV.done, { elapsedMs: Date.now() - startedAt, cancelled: true })
        return
      case 'locate':
        return locate(args.id as string | null)
      case 'refresh_wifi':
        return refreshWifi()
      case 'open_location_settings':
        wifiState = 'ready'
        return true
      case 'open_undox':
        window.open('https://undoxgroup.com', '_blank', 'noopener')
        return
      case 'open_link':
        window.open(String(args.url), '_blank', 'noopener')
        return
      case 'open_web':
        window.open(String(args.url), '_blank', 'noopener')
        return
      case 'save_report': {
        const name = String(args.name)
        if (!/^[\x20-\x7e]+\.(html|json|csv)$/.test(name)) throw new Error('invalid name')
        ;(window as unknown as Record<string, unknown>).__airsafeReport = args.content
        return `C:\\Users\\Voyageur\\Documents\\AirSafe\\${name}`
      }
      case 'reveal':
        return
      default:
        throw new Error(`unknown command ${cmd}`)
    }
  },
}
