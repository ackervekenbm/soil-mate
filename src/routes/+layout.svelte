<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { onMount } from 'svelte'
  import { afterNavigate, goto } from '$app/navigation'
  import { asset, resolve } from '$app/paths'
  import { navigating, page } from '$app/state'
  import { onOrigin } from '#lib/address.ts'
  import { today } from '#lib/care/dates.ts'
  import type { LayoutProps } from './$types'
  import '../app.css'

  let { data, children }: LayoutProps = $props()

  // Only the browser knows which address was opened: behind a proxy the server may not.
  let elsewhere = $state<string | null>(null)
  afterNavigate(() => {
    elsewhere = onOrigin(data.origin, location)
  })

  // A home screen app or a tab can stay open for days. Only pages that show today: anywhere else this
  // would undo what is typed in a form.
  // shortcut: a device with a wrong date refreshes every minute; keep the days it tried if that ever matters.
  const outdated = () => page.data.today && page.data.today !== today(data.timeZone)
  async function newDay() {
    if (document.hidden || !outdated()) return
    // Without the server this would show the error page. The next minute tries again.
    if (!(await fetch(resolve('/healthz')).catch(() => null))?.ok) return
    // Meanwhile you may have tapped a link: this must not take you back.
    if (navigating.to || !outdated()) return
    // Not `refreshAll`, which keeps yesterday's answer and its Undo on the page.
    // eslint-disable-next-line svelte/no-navigation-without-resolve -- this same page
    await goto(page.url.href, { replace: true, reset: false, refreshAll: true })
  }
  onMount(() => {
    const timer = setInterval(newDay, 60_000)
    return () => clearInterval(timer)
  })

  const current = (...starts: string[]) =>
    starts.some((start) => page.route.id === start || page.route.id?.startsWith(`${start}/`)) ? 'page' : undefined
</script>

<svelte:document onvisibilitychange={newDay} />

<header>
  <a class="brand" href={resolve('/')}>
    <img src={asset('favicon.svg')} alt="" width="40" height="40" />
    Soil Mate
  </a>
  <nav>
    <a href={resolve('/')} aria-current={page.route.id === '/' ? 'page' : undefined}>Today</a>
    <a href={resolve('/plants')} aria-current={current('/plants')}>Plants</a>
    <a href={resolve('/research')} aria-current={current('/research', '/species')}>Research</a>
  </nav>
  <a class="gear" href={resolve('/settings')} aria-label="Settings" aria-current={current('/settings')}>
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke-width="3.6" stroke-dasharray="3.7 3.37" />
      <circle cx="12" cy="12" r="5.6" stroke-width="4" />
    </svg>
  </a>
</header>

<main>
  {#if elsewhere}
    <p class="notice alert" role="alert">
      You opened Soil Mate at a different address, and saving only works at
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another address -->
      <a href={elsewhere}>{data.origin}</a>.
    </p>
  {/if}

  {@render children()}
</main>

<style>
  header,
  main {
    max-width: 68rem;
    margin: 0 auto;
    padding: 0.75rem max(1rem, env(safe-area-inset-right)) 0.75rem max(1rem, env(safe-area-inset-left));
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding-top: calc(0.75rem + var(--top));
    padding-bottom: 0;
  }
  main {
    padding-bottom: calc(var(--bar) + env(safe-area-inset-bottom) + 1.5rem);
  }
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    min-height: 2.75rem;
    color: inherit;
    font: 700 1.1rem var(--rounded);
    text-decoration: none;
  }
  .gear {
    display: grid;
    place-content: center;
    width: 2.75rem;
    height: 2.75rem;
    margin-right: -0.5rem;
    color: var(--quiet);
  }
  .gear[aria-current] {
    color: var(--link);
  }
  .gear svg {
    fill: none;
    stroke: currentColor;
  }

  nav {
    --seed: #a98f6f;
    --sprout: #a4d285;
    display: flex;
  }
  nav a {
    display: flex;
    flex: 1;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: var(--bar);
    font: 700 1.0625rem/1.4 var(--rounded);
    font-size: min(1.0625rem, 7vw); /* large text must not break a word */
    text-decoration: none;
  }
  /* A seed, or on the current page a sprout */
  nav a::before {
    content: '';
    width: 0.65rem;
    height: 0.4rem;
    margin: 0.6rem 0 0.35rem;
    border-radius: 50%;
    background: var(--seed);
  }
  nav a[aria-current]::before {
    width: 2.2rem;
    height: 1.35rem;
    margin: 0;
    border-radius: 0;
    background: var(--sprout);
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 50 32'%3E%3Cpath d='M23 32V20Q6 22 4 4Q22 2 25 15Q28 2 46 4Q44 22 27 20V32Z'/%3E%3C/svg%3E")
      center / contain no-repeat;
    transform-origin: bottom;
  }

  @media (max-width: 47.99rem) {
    nav {
      position: fixed;
      z-index: 2;
      inset: auto 0 0;
      padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
      background: var(--soil);
    }
    nav a {
      color: var(--on-soil);
    }
    nav a[aria-current] {
      color: var(--sun);
    }
    nav a:focus-visible {
      outline-color: var(--sun);
      outline-offset: -5px;
    }
  }

  @media (min-width: 48rem) {
    nav {
      --sprout: var(--plant);
      margin-left: auto;
    }
    nav a {
      min-width: 7rem;
      color: inherit;
    }
    main {
      padding-bottom: 1.5rem;
    }
  }

  /* Forced colours drop every background: the current page needs one of the system's own. */
  @media (forced-colors: active) {
    nav {
      border-top: 1px solid CanvasText;
    }
    nav a::before {
      background: CanvasText;
    }
    nav a[aria-current]::before {
      background: Highlight;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    nav a[aria-current]::before {
      animation: sprout 0.35s ease-out;
    }
  }
  @keyframes sprout {
    from {
      transform: scaleY(0);
    }
  }
</style>
