<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import { page } from '$app/state'

  let title = $derived(page.status === 404 ? 'Not found' : 'Something went wrong')
</script>

<svelte:head>
  <title>{title} · Soil Mate</title>
</svelte:head>

<h1>{title}</h1>
<p>
  {#if page.status === 404 && page.error?.message === 'Not Found'}
    There is no page at this address.
  {:else if page.status >= 500}
    Soil Mate could not do this. Try again in a moment.
  {:else}
    {page.error?.message}
  {/if}
</p>
<p><a class="button main" href={resolve('/')}>Go to Today</a></p>
