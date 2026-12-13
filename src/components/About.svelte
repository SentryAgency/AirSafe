<script lang="ts">
  import Icon from '../lib/Icon.svelte'
  import Logo from './Logo.svelte'
  import { api } from '../lib/api'
  import { t } from '../lib/i18n'
  import { SLOGAN } from '../lib/brand'
  import mask from '../assets/sentry-mask.png'
</script>

<div class="page">
  <div class="col">
    <div class="head">
      <div class="ttl">
        <h1>{t('about.title')}</h1>
        <p class="sub">AirSafe <span class="mono">{__APP_VERSION__}</span></p>
      </div>
    </div>

    <div class="body">
      <div class="id">
        <Logo size={56} />
        <div>
          <div class="name">AirSafe</div>
          <div class="slogan" lang="en">{SLOGAN}</div>
          <div class="cap">{t('tb.by')}</div>
        </div>
      </div>

      <p>{t('about.text')}</p>

      <div class="sentry">
        <div class="sh">
          <img src={mask} alt="" width="21" height="32" />
          <div><h2>Sentry</h2><p class="tag">{t('about.sentryTag')}</p></div>
        </div>
        <p class="muted">{t('about.sentry')}</p>
        <button class="btn primary" onclick={() => api.openSentry()}>sentry-agency.com<Icon name="external" size={13} /></button>
      </div>

      <dl class="kv">
        <dt>{t('about.version')}</dt><dd class="mono sel">{__APP_VERSION__}</dd>
        <dt>{t('about.fonts')}</dt><dd>{t('about.fontsValue')}</dd>
        <dt>{t('about.data')}</dt><dd>{t('about.dataValue')}</dd>
      </dl>
    </div>
  </div>
</div>

<style>
  .body { max-width: 560px; display: flex; flex-direction: column; gap: 18px; }
  .id { display: flex; align-items: center; gap: 14px; padding: 16px 0; border-top: 1px solid var(--border-strong); border-bottom: 1px solid var(--line); }
  .name { font-size: 18px; font-weight: 600; line-height: 1.2; }
  .slogan { margin: 2px 0 4px; font-size: 13px; color: var(--text2); }
  .sentry { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
  .sentry .btn { margin-top: 4px; }
  .sh { display: flex; align-items: center; gap: 12px; }
  .sh h2 { margin: 0; }
  .tag { margin: 1px 0 0; font-size: 13px; font-weight: 500; color: var(--accent); }
</style>
