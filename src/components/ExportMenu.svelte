<script lang="ts">
  import Icon from '../lib/Icon.svelte'
  import { t, type Key } from '../lib/i18n'
  import { FORMATS, type ReportFormat } from '../lib/report'
  import { app, exportReport } from '../lib/state.svelte'

  // A button that opens the list of report formats. `block` makes it span its container (report panel).
  let { label, primary = false, block = false }: { label: string; primary?: boolean; block?: boolean } = $props()

  let open = $state(false)
  let root: HTMLDivElement
  let trigger: HTMLButtonElement
  let items: HTMLButtonElement[] = $state([])

  function show() {
    open = true
    queueMicrotask(() => items[0]?.focus())
  }
  function hide(refocus = true) {
    open = false
    if (refocus) trigger?.focus()
  }

  function pick(f: ReportFormat) {
    hide()
    exportReport(f)
  }

  function keys(e: KeyboardEvent) {
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    // Escape closes the menu only, not the device panel behind it.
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

<div class="exp" class:block bind:this={root}>
  <button
    class="btn"
    class:primary
    bind:this={trigger}
    aria-haspopup="menu"
    aria-expanded={open}
    disabled={app.exporting}
    onclick={() => (open ? hide() : show())}
    onkeydown={(e) => e.key === 'ArrowDown' && (e.preventDefault(), show())}
  >
    {app.exporting ? t('exp.busy') : label}<Icon name="down" size={14} />
  </button>
  {#if open}
    <div class="menu" role="menu" aria-label={t('exp.menu')} tabindex="-1" onkeydown={keys}>
      {#each FORMATS as f, i (f)}
        <button class="item" role="menuitem" bind:this={items[i]} onclick={() => pick(f)}>
          <span class="top"><b>{t(`exp.${f}` as Key)}</b><span class="ext">.{f}</span></span>
          <span class="txt">{t(`exp.${f}Text` as Key)}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .exp { position: relative; display: inline-flex; }
  .exp.block { display: flex; }
  .exp.block > .btn { flex: 1; justify-content: center; }
  .btn :global(.ic) { margin-right: -3px; }
  .btn[aria-expanded='true'] :global(.ic) { transform: rotate(180deg); }
  .menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 20; width: 300px; padding: 4px; border: 1px solid var(--border); background: var(--panel); box-shadow: 0 18px 40px -20px rgba(0, 0, 0, 0.45); animation: drop 160ms var(--ease); }
  .block .menu { left: 0; right: 0; width: auto; }
  .item { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 9px 10px; border: 0; border-radius: 0; background: transparent; color: var(--text); text-align: left; font: inherit; }
  .item + .item { border-top: 1px solid var(--line); }
  .item:hover, .item:focus-visible { background: var(--hover); outline: none; }
  .item:focus-visible { box-shadow: inset 2px 0 0 var(--accent); }
  .top { display: flex; align-items: baseline; gap: 8px; width: 100%; }
  .top b { font-size: 13px; font-weight: 600; }
  .ext { margin-left: auto; font: 500 10px/1 var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--text3); }
  .txt { font-size: 12px; line-height: 1.4; color: var(--text2); }
  @keyframes drop { from { opacity: 0; transform: translateY(-4px); } }
</style>
