<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { asset, resolve } from '$app/paths'
  import AnswerButtons from '#lib/components/AnswerButtons.svelte'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import Steps from '#lib/components/Steps.svelte'
  import { niceDate } from '#lib/care/dates.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()
</script>

<svelte:head>
  <title>Today · Soil Mate</title>
</svelte:head>

<h1>Today</h1>

{#if form?.message}
  <p class="notice lines" role="status">{form.message}</p>
{/if}

{#if data.round.done < data.round.total}
  <p class="quiet">Feeding round: {data.round.done} of {data.round.total} done</p>
{/if}

<div class="due">
  {#each data.due as { plant, photo, question, wateredToday, watering, warning } (plant.id)}
    <section class="card" id="plant-{plant.id}">
      <div class="who">
        <PlantPhoto id={plant.id} name={plant.name} version={photo} small />
        <h2><a href={resolve('/plants/[id]', { id: String(plant.id) })}>{plant.name}</a> <span>{plant.room}</span></h2>
      </div>
      {#if wateredToday}
        <p>You watered it today.</p>
      {/if}
      {#if watering && !wateredToday}
        <p>Water it like this, then tap Watered. The amount is a starting point, not an exact number.</p>
        <Steps steps={watering.steps} />
      {:else if !watering}
        <p class="question">{question}</p>
      {/if}
      {#if warning}
        <p class="notice lines">{warning}</p>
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
</div>

{#if data.waiting}
  <p class="card">
    {data.waiting === 1 ? '1 plant needs' : `${data.waiting} plants need`} research before I can say when to check.
    <a class="button main" href={resolve('/research')}>Do the research</a>
  </p>
{/if}

{#if !data.plants}
  <div class="calm">
    <img src={asset('favicon.svg')} alt="" width="200" height="200" />
    <h2>Hello! I'm your Soil Mate.</h2>
    <p>
      Tell me about your plants, and I'll say when to stick a finger in the soil, how much water to give, and when to
      feed them.
    </p>
    <p>No plants yet. <a class="button main" href={resolve('/plants/new')}>Add your first plant</a></p>
  </div>
{:else if data.next}
  <div class="calm">
    <img src={asset('favicon.svg')} alt="" width="200" height="200" />
    <p>Nothing to check today. Enjoy your plants! Next up: {data.next.name}, on {niceDate(data.next.date)}.</p>
  </div>
{/if}

<style>
  /* An answer takes its plant off the page, so what it said has to stay in sight. */
  .notice[role='status'] {
    position: sticky;
    z-index: 1;
    top: calc(0.5rem + env(safe-area-inset-top));
  }
  .due {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
    gap: 0 1.5rem;
    align-items: start;
  }
  .who {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  h2 {
    min-width: 0;
    margin: 0;
    font-size: 1.5rem;
  }
  .who a {
    color: inherit;
  }
  .who span {
    display: block;
    color: var(--quiet);
    font: 1rem/1.4 system-ui, sans-serif;
  }
  .calm h2 {
    margin-bottom: 0.5rem;
  }
  .calm {
    max-width: 30rem;
    margin: 2rem auto;
    text-align: center;
  }
  .calm img {
    max-width: 60%;
    height: auto;
    margin-bottom: 1rem;
  }
  .button {
    display: grid;
    margin-top: 0.75rem;
  }
</style>
