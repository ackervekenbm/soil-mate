<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import AnswerButtons from '#lib/components/AnswerButtons.svelte'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import { niceDate } from '#lib/care/dates.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()
</script>

<svelte:head>
  <title>Today · Soil Mate</title>
</svelte:head>

<h1>Today</h1>

{#if form?.message}
  <p role="status" style="white-space: pre-line">{form.message}</p>
{/if}

{#if data.round.done < data.round.total}
  <p>Feeding round: {data.round.done} of {data.round.total} done</p>
{/if}

{#each data.due as { plant, photo, question, wateredToday, watering, warning } (plant.id)}
  <section id="plant-{plant.id}">
    <h2><a href={resolve('/plants/[id]', { id: String(plant.id) })}>{plant.name}</a> ({plant.room})</h2>
    <PlantPhoto id={plant.id} name={plant.name} version={photo} small />
    {#if wateredToday}
      <p>You watered it today.</p>
    {/if}
    {#if watering && !wateredToday}
      <p>Water it like this, then tap Watered. The amount is a starting point, not an exact number.</p>
      <p style="white-space: pre-line">{watering.steps}</p>
    {:else if !watering}
      <p>{question}</p>
    {/if}
    {#if warning}
      <p style="white-space: pre-line">{warning}</p>
    {/if}
    <AnswerButtons
      {plant}
      {watering}
      answers={!watering
        ? ['dry', 'boneDry', 'stillWet', 'later']
        : wateredToday
          ? ['stillWet', 'later']
          : ['watered', 'stillWet', 'later']}
    />
  </section>
{/each}

{#if data.waiting}
  <p>
    {data.waiting === 1 ? '1 plant needs' : `${data.waiting} plants need`} research before I can say when to check.
    <a href={resolve('/research')}>Do the research</a>
  </p>
{/if}

{#if !data.plants}
  <p>No plants yet. <a href={resolve('/plants/new')}>Add your first plant</a></p>
{:else if data.next}
  <p>Nothing to check today. Enjoy your plants! Next up: {data.next.name}, on {niceDate(data.next.date)}.</p>
{/if}
