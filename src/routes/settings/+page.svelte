<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { afterNavigate } from '$app/navigation'
  import { resolve } from '$app/paths'
  import StylePicker from '#lib/components/StylePicker.svelte'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()

  let github = $derived(`https://github.com/${data.build.repo}`)

  // Back to the page you came from; Today when this one was opened directly.
  let cameFromApp = $state(false)
  afterNavigate(({ from }) => {
    cameFromApp = from !== null
  })
  function back(event: MouseEvent) {
    if (!cameFromApp) return
    event.preventDefault()
    history.back()
  }
</script>

<svelte:head>
  <title>Settings · Soil Mate</title>
</svelte:head>

{#snippet link(href: string, text: string)}
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site -->
  <a class="alone" {href} target="_blank" rel="noopener noreferrer">{text}</a>
{/snippet}

{#snippet state(on: boolean)}
  <span class={['state', { on }]}>{on ? 'Set up' : 'Not set up'}</span>
{/snippet}

<div class="narrow">
  <p><a class="alone" href={resolve('/')} onclick={back}>Back</a></p>
  <h1>Settings</h1>

  <StylePicker chosen={data.style} />

  <section class="card">
    <div class="head">
      <h2>Recognising plants</h2>
      {@render state(data.plantnet)}
    </div>
    {#if data.plantnet}
      <p>Pl@ntNet can tell you what a plant is from your photos.</p>
    {:else}
      <p>With a free Pl@ntNet key, Soil Mate can tell you what a plant is from your photos.</p>
      <p>Missing: <code>PLANTNET_API_KEY</code></p>
    {/if}
  </section>

  <section class="card">
    <div class="head">
      <h2>Daily message</h2>
      {@render state(!data.telegramMissing.length)}
    </div>
    {#if data.telegramMissing.length}
      <p>With a Telegram bot, Soil Mate can send you a message on days when a plant needs a look.</p>
      <p>
        Missing: {#each data.telegramMissing as name, i (name)}{i ? ' and ' : ''}<code>{name}</code>{/each}
      </p>
    {:else}
      <p>Telegram, at {data.reminderHour}:00, on days when a plant needs a look or waits for research.</p>
    {/if}
  </section>

  <p class="quiet">
    You change recognition and messages on your server, not here.
    {@render link(`${github}#features-in-detail`, 'How to set them up')}
  </p>

  <h2>About Soil Mate</h2>
  <dl class="card">
    <dt>Build</dt>
    <dd>
      {#if data.build.sha === 'dev'}
        development build
      {:else}
        {@render link(`${github}/commit/${data.build.sha}`, data.build.sha.slice(0, 7))}{data.build.time &&
          `, ${data.build.time}`}
      {/if}
    </dd>
    <dt>Source</dt>
    <dd>{@render link(github, data.build.repo)}</dd>
    <dt>Feedback</dt>
    <dd>{@render link(`${github}/issues/new?template=bug.yml&version=${data.build.sha}`, 'Report an issue')}</dd>
    <dt>Licence</dt>
    <dd>{@render link(`${github}/blob/main/LICENSE`, 'AGPL-3.0-or-later')}</dd>
  </dl>
</div>

<style>
  .head h2 {
    margin: 0;
  }
  .state {
    padding: 0.1rem 0.5rem;
    border: 2px solid var(--line);
    border-radius: var(--wobble);
    background: var(--later);
    font: 700 0.95rem/1.5 var(--rounded);
  }
  .state.on {
    background: var(--leaf);
    color: var(--on-leaf);
  }
</style>
