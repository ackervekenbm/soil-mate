<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { onMount } from 'svelte'
  import { resolve } from '$app/paths'
  import { MONTHS } from '#lib/care/dates.ts'
  import SaveForm from '#lib/components/SaveForm.svelte'
  import { focusOn } from '#lib/focusOn.ts'
  import { speciesPath } from '#lib/speciesPath.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  // The browser allows copying only over HTTPS or on localhost, and only with JavaScript.
  let canCopy = $state(false)
  let copied = $state(false)
  onMount(() => {
    canCopy = !!navigator.clipboard
  })
  // A saved profile changes the request: what was copied is the old one.
  $effect(() => {
    void data.prompt
    copied = false
  })

  async function copy() {
    await navigator.clipboard.writeText(data.prompt)
    copied = true
  }
</script>

<svelte:head>
  <title>Research · Soil Mate</title>
</svelte:head>

<div class="narrow">
  <h1>Research</h1>

  {#if form?.saved}
    <p class="notice" role="status" tabindex="-1" {@attach focusOn(form.saved)}>
      Saved {form.saved}.
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- speciesPath resolves -->
      <a href={speciesPath(form.saved)}>Edit it</a>
    </p>
  {/if}

  {#if form?.errors?.length}
    <!-- After a save the focus is on "Saved": the errors left are old news. -->
    <div class="notice alert" role="alert" tabindex="-1" {@attach focusOn(!form.saved && form.errors)}>
      <ul>
        {#each form.errors as error, i (i)}
          <li>
            {#if error.species}<strong>{error.species}</strong>:{/if}
            {error.message}
          </li>
        {/each}
      </ul>
    </div>
  {/if}

  {#if form?.preview?.length}
    <h2 tabindex="-1" {@attach focusOn(!form.saved && !form.errors.length && form.preview)}>Check before you approve</h2>
    <p>Open the sources. Approve a profile only if they say the same.</p>
    {#each form.preview as p (p.species)}
      <section class="card">
        <h3>{p.species} ({p.commonName})</h3>
        <dl>
          <dt>Soil check</dt>
          <dd>{p.check}</dd>
          <dt>Check the soil every</dt>
          <dd>{p.summerDays} days from April to September, {p.winterDays} days from October to March</dd>
          <dt>Light</dt>
          <dd>{p.light}</dd>
          <dt>Plant food</dt>
          <dd>every {p.feedDays} days, from {MONTHS[p.feedFrom - 1]} to {MONTHS[p.feedTo - 1]}</dd>
          <dt>Slow drip</dt>
          <dd>{p.dripOk ? 'fine for this plant' : 'not for this plant, it likes to dry out'}</dd>
          <dt>Tips</dt>
          <dd>{p.tips}</dd>
          <dt>Too much water</dt>
          <dd>
            <ul>
              {#each p.overwatered as sign, i (i)}
                <li>{sign}</li>
              {/each}
            </ul>
          </dd>
          <dt>Too little water</dt>
          <dd>
            <ul>
              {#each p.underwatered as sign, i (i)}
                <li>{sign}</li>
              {/each}
            </ul>
          </dd>
          <dt>Sources</dt>
          <dd>
            <ul>
              {#each p.sources as source (source.url)}
                <li>
                  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site -->
                  <a class="alone" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
                  <span class="quiet">{new URL(source.url).hostname}</span>
                </li>
              {/each}
            </ul>
          </dd>
        </dl>
        <SaveForm action="?/approve" enctype="multipart/form-data">
          <input type="hidden" name="profile" value={JSON.stringify(p)} />
          <input type="hidden" name="others" value={JSON.stringify(form.preview.filter((o) => o !== p))} />
          <input type="hidden" name="errors" value={JSON.stringify(form.errors)} />
          <input type="hidden" name="text" value={form.text} />
          <button class="main">Approve {p.species}</button>
        </SaveForm>
      </section>
    {/each}
  {/if}

  {#snippet steps()}
    <h2>1. Copy this request into an AI chat</h2>
    <p>Use one that can search the web.</p>
    <textarea readonly rows="7" cols="70" aria-label="Request for the AI chat" value={data.prompt}></textarea>
    {#if canCopy}
      <p>
        <button class="main" type="button" onclick={copy}>Copy the request</button>
        <span role="status">{copied ? 'Copied' : ''}</span>
      </p>
    {/if}

    <h2>2. Paste the whole reply here</h2>
    <!-- multipart, because URL encoding can triple a long reply past the server's size limit -->
    <SaveForm action="?/preview" enctype="multipart/form-data">
      <textarea name="text" required rows="7" cols="70" aria-label="Reply from the AI chat" value={form?.text ?? ''}
      ></textarea>
      <p><button class="main">Show the profiles</button></p>
    </SaveForm>

    <h2>Or type a profile in yourself</h2>
    <ul>
      {#each data.wanted as name (name)}
        <li>
          <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- speciesPath resolves -->
          <a class="alone" href={speciesPath(name)}>{name}</a>
        </li>
      {/each}
    </ul>
  {/snippet}

  {#if !data.plants}
    <p>Here you look up what your plants need. Add a plant first.</p>
    <p><a class="button main" href={resolve('/plants/new')}>Add your first plant</a></p>
  {:else if !data.wanted.length}
    <p>Every species has a profile, so every plant has a schedule.</p>
    <p><a class="button main" href={resolve('/')}>See what needs a look today</a></p>
  {:else if form?.preview?.length}
    <!-- Done already: what counts now is the check above. -->
    <details>
      <summary>Ask again, or paste another reply</summary>
      {@render steps()}
    </details>
  {:else}
    {@render steps()}
  {/if}
</div>

<style>
  textarea {
    margin-bottom: 0.75rem;
  }
  h2:not(:first-of-type) {
    margin-top: 2rem;
  }
  li .quiet {
    display: block;
    margin-bottom: 0.5rem;
    font-size: 0.95rem;
  }
</style>
