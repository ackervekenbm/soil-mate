<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import { MONTHS } from '#lib/care/dates.ts'
  import SaveForm from '#lib/components/SaveForm.svelte'
  import { focusOn } from '#lib/focusOn.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  const MAX_SOURCES = 8

  let values = $derived(form?.values ?? data.values)
  // Two empty rows to add sources in; saving gives two more.
  let rows = $derived(
    Array.from(
      { length: Math.min(values.sources.length + 2, MAX_SOURCES) },
      (_, i) => values.sources[i] ?? { title: '', url: '' },
    ),
  )
</script>

<svelte:head>
  <title>{data.species} · Soil Mate</title>
</svelte:head>

<div class="narrow">
  <h1>{data.species}</h1>
  <p><a class="alone" href={resolve('/research')}>Back to research</a></p>

  {#if form?.saved}
    <p class="notice" role="status" tabindex="-1" {@attach focusOn(form.saved)}>Saved.</p>
  {/if}

  {#if form?.errors}
    <div class="notice alert" tabindex="-1" {@attach focusOn(form.errors)}>
      <p role="alert">{data.species} was not saved. Change this and save again:</p>
      <ul>
        {#each form.errors as message (message)}
          <li>{message}</li>
        {/each}
      </ul>
    </div>
  {/if}

  {#snippet days(name: 'summerDays' | 'winterDays' | 'feedDays', label: string, min: number, max: number)}
    <p>
      <label>{label} <input {name} type="number" {min} {max} value={values[name]} /></label>
    </p>
  {/snippet}

  {#snippet month(name: 'feedFrom' | 'feedTo', label: string)}
    <p>
      <label>
        {label}
        <select {name} value={values[name]}>
          <option value="">Choose a month</option>
          {#each MONTHS as monthName, i (monthName)}
            <option value={String(i + 1)}>{monthName}</option>
          {/each}
        </select>
      </label>
    </p>
  {/snippet}

  {#snippet area(name: 'tips' | 'overwatered' | 'underwatered', label: string)}
    <p>
      <label>{label} <textarea {name} rows="4" cols="60" value={values[name]}></textarea></label>
    </p>
  {/snippet}

  <SaveForm>
    <p><label>Common name <input name="commonName" value={values.commonName} /></label></p>
    <p>
      <label>
        Soil check question, where "yes" means water now <input name="check" size="60" value={values.check} />
      </label>
    </p>
    {@render days('summerDays', 'Days between soil checks, April to September', 2, 90)}
    {@render days('winterDays', 'Days between soil checks, October to March', 2, 90)}
    <p><label>Light <input name="light" size="60" value={values.light} /></label></p>
    {@render days('feedDays', 'Days between feeds', 7, 365)}
    {@render month('feedFrom', 'Feed from')}
    {@render month('feedTo', 'Feed until')}
    <p>
      <label><input name="dripOk" type="checkbox" checked={values.dripOk} /> A slow drip is fine for this plant</label>
    </p>
    {@render area('tips', 'Tips')}
    {@render area('overwatered', 'Signs of too much water, one per line')}
    {@render area('underwatered', 'Signs of too little water, one per line')}

    <fieldset>
      <legend>Sources: at least two pages that say this, with addresses starting https://</legend>
      <!-- Keyed by row, not number: the server closes gaps, and a field that was and is '' would keep its text. -->
      {#each rows as source, i (source)}
        <p class="source">
          <label>Title {i + 1} <input name="sourceTitle" value={source.title} /></label>
          <label>Address {i + 1} <input name="sourceUrl" type="url" size="50" value={source.url} /></label>
          {#if source.url.startsWith('https://')}
            <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site -->
            <a class="alone" href={source.url} target="_blank" rel="noopener noreferrer">Open</a>
          {/if}
        </p>
      {/each}
    </fieldset>

    <p><button class="main">Save</button></p>
  </SaveForm>
</div>

<style>
  .source {
    display: grid;
    gap: 0.6rem;
    margin-bottom: 1.5rem;
  }
</style>
