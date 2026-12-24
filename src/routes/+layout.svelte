<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { afterNavigate } from '$app/navigation'
  import { resolve } from '$app/paths'
  import { onOrigin } from '#lib/address.ts'
  import type { LayoutProps } from './$types'

  let { data, children }: LayoutProps = $props()

  // Only the browser knows which address was opened: behind a proxy the server may not.
  let elsewhere = $state<string | null>(null)
  afterNavigate(() => {
    elsewhere = onOrigin(data.origin, location)
  })
</script>

{#if elsewhere}
  <p role="alert">
    You opened Soil Mate at a different address, and saving only works at
    <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another address -->
    <a href={elsewhere}>{data.origin}</a>.
  </p>
{/if}

<nav>
  <a href={resolve('/')}>Today</a>
  <a href={resolve('/plants')}>Plants</a>
  <a href={resolve('/research')}>Research</a>
</nav>

{@render children()}
