<script lang="ts">
  import Icon from '../lib/Icon.svelte'
  import { api } from '../lib/api'
  import { title } from '../lib/display'
  import { hasKey, t, type Key } from '../lib/i18n'
  import { COUNTRIES, GENERIC, PLATFORMS, countryName, countryOf, currentCountry, type Link } from '../lib/kit'
  import { prefs, setCountry, setPlatform } from '../lib/prefs.svelte'
  import { app, toast, verdictOf } from '../lib/state.svelte'
  import ExportMenu from './ExportMenu.svelte'

  // "I found something": what to do, in order, when a camera, microphone or tracker turns up in a rental.
  // Facts come from src-tauri/data/kit.json, texts from the dictionaries (kit.*).
  const country = $derived(currentCountry())
  const c = $derived(countryOf(country))
  const emergency = $derived(c?.emergency ?? '112')
  const platform = $derived(PLATFORMS.find((p) => p.id === prefs.platform) ?? PLATFORMS[0])
  const countries = $derived(
    COUNTRIES.filter((x) => x.id !== GENERIC)
      .map((x) => ({ id: x.id, name: countryName(x.id) }))
      .sort((a, b) => a.name.localeCompare(b.name, prefs.lang)),
  )
  const flagged = $derived(Object.values(app.devices).filter((d) => ['suspect', 'check'].includes(verdictOf(d))))

  /** Keys numbered from 1 that exist: kit.pf.airbnb.1, kit.pf.airbnb.2... */
  function numbered(prefix: string): Key[] {
    const out: Key[] = []
    for (let i = 1; hasKey(`${prefix}.${i}`); i++) out.push(`${prefix}.${i}` as Key)
    return out
  }
  const text = (key: string, params?: Record<string, string | number>) => (hasKey(key) ? t(key, params) : '')
  const law = $derived(text(`kit.law.${country}`) || text(`kit.law.${GENERIC}`))
  const file = $derived(text(`kit.file.${country}`) || text(`kit.file.${GENERIC}`))

  const deviceLines = $derived(
    flagged.length
      ? flagged
          .map((d) => {
            const where = [d.ip, d.vendor].filter(Boolean).join(', ')
            return `- ${title(d)}${where ? ` (${where})` : ''}`
          })
          .join('\n')
      : t('kit.msg.noDevice'),
  )
  const name = $derived(platform?.name ?? t('kit.platformOther'))
  const toPlatform = $derived(t('kit.msg.platform', { devices: deviceLines, platform: name }))
  const toHost = $derived(t('kit.msg.host', { platform: name }))

  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s)
    } catch {
      const area = document.createElement('textarea')
      area.value = s
      area.setAttribute('readonly', '')
      area.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
      document.body.append(area)
      area.focus({ preventScroll: true })
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      if (!ok) return toast(t('kit.copyError'))
    }
    toast(t('kit.copied'))
  }
  /** The address shown on a link button: its site, which reads the same in every language. */
  const host = (url: string) => new URL(url).hostname.replace(/^www\./, '')
  const open = (l: Link) => api.openLink(l.url).catch(() => toast(t('kit.linkError')))
</script>

{#snippet links(list: Link[])}
  {#if list.length}
    <div class="links">
      {#each list as l (l.url)}
        <button class="btn quiet" title={l.name} onclick={() => open(l)}><span>{text(`kit.link.${l.kind}`) || l.name}</span><span class="nm">{host(l.url)}</span><Icon name="external" /></button>
      {/each}
    </div>
  {/if}
{/snippet}

{#snippet message(label: string, body: string)}
  <div class="msg">
    <div class="mh"><span class="cap">{label}</span><button class="btn quiet sm" onclick={() => copy(body)}>{t('kit.copy')}</button></div>
    <pre class="sel">{body}</pre>
  </div>
{/snippet}

<main class="page">
  <section class="col kit">
    <div class="head">
      <div class="ttl">
        <h1>{t('kit.title')}</h1>
        <p class="sub">{t('kit.lead')}</p>
      </div>
    </div>
    {#if flagged.length}
      <p class="note">{t('kit.flagged', { n: flagged.length })}</p>
    {/if}

    <ol class="steps">
      <li>
        <h2>{t('kit.s1.title')}</h2>
        <p>{t('kit.s1.text', { n: emergency })}</p>
        <p class="muted">{t('kit.s1.host')}</p>
      </li>
      <li>
        <h2>{t('kit.s2.title')}</h2>
        <ul>
          {#each numbered('kit.s2') as k (k)}<li>{t(k)}</li>{/each}
        </ul>
        <div class="row-btns"><ExportMenu label={t('rep.export')} /></div>
      </li>
      <li>
        <h2>{t('kit.s3.title', { platform: name })}</h2>
        <div class="segs" role="group" aria-label={t('kit.platform')}>
          {#each PLATFORMS as p (p.id)}
            <button class="seg" aria-pressed={platform?.id === p.id} onclick={() => setPlatform(p.id)}>{p.name}</button>
          {/each}
        </div>
        {#if platform}
          <ul>
            {#each numbered(`kit.pf.${platform.id}`) as k (k)}<li>{t(k)}</li>{/each}
          </ul>
          {#if text(`kit.refund.${platform.id}`)}<p class="muted">{text(`kit.refund.${platform.id}`)}</p>{/if}
          {@render links(platform.links)}
        {/if}
        {@render message(t('kit.msg.platformLabel', { platform: name }), toPlatform)}
      </li>
      <li>
        <h2>{t('kit.s4.title')}</h2>
        <label class="pick">
          <span class="cap">{t('kit.country')}</span>
          <select value={country} onchange={(e) => setCountry(e.currentTarget.value)}>
            {#each countries as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
            <option value={GENERIC}>{t('kit.countryOther')}</option>
          </select>
        </label>
        {#if law}<p>{law}</p>{/if}
        {#if file}<p>{file}</p>{/if}
        <dl class="kv">
          <dt>{t('kit.emergency')}</dt><dd class="mono">{emergency}</dd>
          {#if c?.police}<dt>{t('kit.police')}</dt><dd class="mono">{c.police}</dd>{/if}
          {#each c?.refs ?? [] as r (r)}<dt>{t('kit.ref')}</dt><dd>{r}</dd>{/each}
        </dl>
        {@render links(c?.links ?? [])}
      </li>
      <li>
        <h2>{t('kit.s5.title')}</h2>
        <p class="muted">{t('kit.s5.text')}</p>
        {@render message(t('kit.msg.hostLabel'), toHost)}
      </li>
    </ol>
    <p class="faint small">{t('kit.disclaimer')}</p>
  </section>
</main>

<style>
  .kit { max-width: 860px; }
  .note { padding: 10px 12px; border-left: 2px solid var(--sus-text); background: var(--hover); font-size: 13px; }
  .steps { list-style: none; counter-reset: s; padding: 0; display: flex; flex-direction: column; border-top: 1px solid var(--border-strong); }
  .steps > li { counter-increment: s; position: relative; padding: 16px 0 18px 40px; border-bottom: 1px solid var(--line); display: flex; flex-direction: column; gap: 10px; font-size: 13px; line-height: 1.55; }
  .steps > li::before { content: counter(s); position: absolute; left: 0; top: 15px; width: 24px; height: 24px; display: grid; place-items: center; border: 1px solid var(--border-strong); font: 500 12px/1 var(--mono); color: var(--text2); }
  .steps ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; color: var(--text2); }
  .links { display: flex; flex-wrap: wrap; gap: 8px; }
  .links .nm { color: var(--text3); font-size: 11.5px; }
  .msg { border: 1px solid var(--line); background: var(--panel); }
  .mh { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px 6px 12px; border-bottom: 1px solid var(--line); }
  .sm { height: 26px; padding: 0 10px; font-size: 12px; }
  pre { margin: 0; padding: 12px; max-height: 260px; overflow: auto; white-space: pre-wrap; font: 12.5px/1.55 var(--font); color: var(--text); }
  .pick { display: flex; flex-direction: column; gap: 4px; align-self: flex-start; }
  select { height: 32px; min-width: 240px; padding: 0 10px; border: 1px solid var(--border-strong); border-radius: 0; background: var(--bg, transparent); color: var(--text); font: 13px var(--font); }
  .kv { max-width: 520px; }
  .small { font-size: 11.5px; }
</style>
