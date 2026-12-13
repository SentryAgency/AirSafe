<script lang="ts">
  import { LANGS, t } from '../lib/i18n'
  import { prefs, setLang } from '../lib/prefs.svelte'
  import type { Lang } from '../lib/types'

  // Title bar button that lists the six languages, each named in its own language.
  let open = $state(false)
  let root: HTMLDivElement
  let trigger: HTMLButtonElement
  let items: HTMLButtonElement[] = $state([])

  function show() {
    open = true
    queueMicrotask(() => items[Math.max(0, LANGS.findIndex((l) => l.id === prefs.lang))]?.focus())
  }
  function hide(refocus = true) {
    open = false
    if (refocus) trigger?.focus()
  }
  function pick(l: Lang) {
    setLang(l)
    hide()
  }
  function keys(e: KeyboardEvent) {
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'Escape') (e.preventDefault(), e.stopPropagation(), hide())
    else if (e.key === 'ArrowDown') (e.preventDefault(), items[(i + 1) % items.length]?.focus())
    else if (e.key === 'ArrowUp') (e.preventDefault(), items[(i - 1 + items.length) % items.length]?.focus())
    else if (e.key === 'Home') (e.preventDefault(), items[0]?.focus())
    else if (e.key === 'End') (e.preventDefault(), items[items.length - 1]?.focus())
    else if (e.key === 'Tab') hide(false)
  }
  function outside(e: PointerEvent) {
    if (open && !root.contains(e.target as Node)) hide(false)
  }
</script>

<svelte:window onpointerdown={outside} />

<div class="lm" bind:this={root}>
  <button
    class="wc lang"
    bind:this={trigger}
    aria-label={t('tb.lang')}
    aria-haspopup="menu"
    aria-expanded={open}
    onclick={() => (open ? hide() : show())}
    onkeydown={(e) => e.key === 'ArrowDown' && (e.preventDefault(), show())}
  >
    {prefs.lang.toUpperCase()}
  </button>
  {#if open}
    <div class="menu" role="menu" aria-label={t('tb.lang')} tabindex="-1" onkeydown={keys}>
      {#each LANGS as l, i (l.id)}
        <button class="item" role="menuitemradio" aria-checked={prefs.lang === l.id} lang={l.id} bind:this={items[i]} onclick={() => pick(l.id)}>
          <span>{l.name}</span><span class="code">{l.id}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .lm { position: relative; align-self: stretch; display: flex; }
  .wc { width: auto; height: 36px; padding: 0 12px; border: 0; border-radius: 0; background: transparent; color: var(--text2); font: 500 11px/1 var(--font); letter-spacing: 0.06em; transition: background-color 150ms var(--ease), color 150ms var(--ease); }
  .wc:hover, .wc[aria-expanded='true'] { background: var(--nav-hover); color: var(--text); }
  .wc:focus-visible { outline-offset: -2px; }
  .menu { position: absolute; top: 100%; right: 0; z-index: 30; width: 180px; padding: 4px; border: 1px solid var(--border); background: var(--panel); box-shadow: 0 18px 40px -20px rgba(0, 0, 0, 0.45); animation: drop 160ms var(--ease); }
  .item { width: 100%; display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 0; border-radius: 0; background: transparent; color: var(--text); font: 13px/1.2 var(--font); text-align: left; }
  .item:hover, .item:focus-visible { background: var(--hover); outline: none; }
  .item:focus-visible { box-shadow: inset 2px 0 0 var(--accent); }
  .item[aria-checked='true'] { color: var(--accent); font-weight: 600; }
  .code { margin-left: auto; font: 500 10px/1 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--text3); }
  @keyframes drop { from { opacity: 0; transform: translateY(-4px); } }
</style>
