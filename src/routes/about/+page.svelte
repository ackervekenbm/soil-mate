<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { asset } from '$app/paths'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  let github = $derived(`https://github.com/${data.repo}`)
</script>

<svelte:head>
  <title>About · Soil Mate</title>
</svelte:head>

{#snippet link(href: string, text: string)}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site -->
  <a class="alone" {href} target="_blank" rel="noopener noreferrer">{text}</a>
{/snippet}

<div class="narrow">
  <h1>About</h1>
  <img src={asset('favicon.svg')} alt="" width="160" height="160" />
  <p>Soil Mate knows your houseplants, tells you when to check the soil, and says exactly how to water and feed them.</p>
  <dl class="card">
    <dt>Build</dt>
    <dd>
      {#if data.sha === 'dev'}
        development build
      {:else}
        {@render link(`${github}/commit/${data.sha}`, data.sha.slice(0, 7))}{data.time && `, ${data.time}`}
      {/if}
    </dd>
    <dt>Source</dt>
    <dd>{@render link(github, data.repo)}</dd>
    <dt>Feedback</dt>
    <dd>{@render link(`${github}/issues`, 'Report an issue')}</dd>
    <dt>Licence</dt>
    <dd>{@render link(`${github}/blob/main/LICENSE`, 'AGPL-3.0-or-later')}</dd>
  </dl>
</div>

<style>
  img {
    display: block;
    margin-bottom: 1rem;
  }
</style>
