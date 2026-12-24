<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import AnswerButtons from '#lib/components/AnswerButtons.svelte'
  import Answered from '#lib/components/Answered.svelte'
  import Missed from '#lib/components/Missed.svelte'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import Steps from '#lib/components/Steps.svelte'
  import { whenDay } from '#lib/care/dates.ts'
  import { amount } from '#lib/care/schedule.ts'
  import { SYMPTOMS } from '#lib/care/symptoms.ts'
  import { speciesPath } from '#lib/speciesPath.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  let plant = $derived(data.plant)
  let awaiting = $derived(data.due && data.dryToday)

  const EVENTS = { dry: 'soil was dry', boneDry: 'soil was bone dry', stillWet: 'still wet, not watered', fed: 'fed' }
  const RECENT_DAYS = 5

  // One line a day, in the order things happened.
  let days = $derived.by(() => {
    const byDay: Record<string, string[]> = {}
    for (const { date, kind, ml } of data.history) {
      ;(byDay[date] ??= []).unshift(kind === 'watered' ? `watered with ${amount(ml!)}` : EVENTS[kind])
    }
    return Object.entries(byDay)
  })
</script>

<svelte:head>
  <title>{plant.name} · Soil Mate</title>
</svelte:head>

<div class="top">
  <div>
    <div class="head">
      <h1>{plant.name}</h1>
      <a class="button" href={resolve('/plants/[id]/edit', { id: String(plant.id) })}>Edit</a>
    </div>
    <p class="quiet">{plant.species}, {plant.room}</p>
    <PlantPhoto id={plant.id} name={plant.name} version={data.photo} />
  </div>

  <div class="care">
    <!-- The anchor of the answer forms: what they answer belongs inside it. -->
    <div id="plant-{plant.id}">
      <Answered message={form?.message} result={form} plantId={plant.id} eventId={form?.message ? data.undo : null} />
      <!-- The answer to "still wet" already ends with the warning. -->
      {#if data.warning && !form?.message?.includes(data.warning)}
        <p class="notice lines">{data.warning}</p>
      {/if}
      {#if !data.profile}
        <section class="card">
          <h2>What does it need?</h2>
          <p>I don't know this species yet, so I can't say when to check it.</p>
          <p><a class="button main" href={resolve('/research')}>Do the research</a></p>
        </section>
      {/if}
      {#if data.wateredToday}
        <p>You watered it today.</p>
      {/if}
      {#if data.profile && data.due}
        <section class="card">
          <h2>{awaiting ? 'Water it now' : 'Check it today'}</h2>
          {#if !awaiting}
            {#if data.missed}
              <Missed {plant} missed={data.missed} />
            {/if}
            <p class="question">{data.profile.check}</p>
          {:else}
            <Steps steps={data.watering?.steps ?? ''} />
          {/if}
          <AnswerButtons
            {plant}
            watering={data.watering}
            answers={awaiting ? ['watered', 'stillWet', 'later'] : ['dry', 'boneDry', 'stillWet', 'later']}
          />
        </section>
      {/if}
      {#if data.missed && !data.due}
        <section class="card">
          <Missed {plant} missed={data.missed} />
        </section>
      {/if}
      {#if data.profile && !data.due && !data.wateredToday}
        <!-- Folded: most days the right thing to do is nothing. -->
        <details class="card">
          <summary>Water it before the next check</summary>
          <p>Only if the soil is dry: {data.profile.check}</p>
          <Steps steps={data.watering?.steps ?? ''} />
          <AnswerButtons {plant} watering={data.watering} answers={['watered']} />
        </details>
      {/if}
      <!-- Without an answer to stand beside, Undo stays out of the way of the steps. -->
      {#if !form?.message}
        <Answered message={undefined} result={null} plantId={plant.id} eventId={data.undo} />
      {/if}
    </div>
  </div>

  <dl class="card facts">
    <div>
      <dt>Next check</dt>
      <dd>
        {#if plant.nextCheck}
          {data.due ? 'today' : whenDay(plant.nextCheck, data.today)}
        {:else}
          after the research
        {/if}
      </dd>
    </div>
    <div>
      <dt>Water each time</dt>
      <dd>about {amount(data.amount)}</dd>
    </div>
    <div>
      <dt>Last watered</dt>
      <dd>{plant.lastWatered ? whenDay(plant.lastWatered, data.today) : 'not yet'}</dd>
    </div>
    <div>
      <dt>Last fed</dt>
      <dd>{plant.lastFed ? whenDay(plant.lastFed, data.today) : 'not yet'}</dd>
    </div>
  </dl>
</div>

<div class="more">
  <section class="card">
    <h2 id="symptoms">Something looks wrong?</h2>
    <form action="#symptoms">
      <p class="symptoms">
        <label>
          What do you see?
          <select name="symptom" value={data.diagnosis?.symptom ?? 'yellow'}>
            {#each Object.entries(SYMPTOMS) as [key, label] (key)}
              <option value={key}>{label}</option>
            {/each}
          </select>
        </label>
        <label>
          Is the soil wet or dry?
          <select name="soil" value={data.diagnosis?.soil ?? 'wet'}>
            <option value="wet">Wet</option>
            <option value="dry">Dry</option>
          </select>
        </label>
        <button>Check</button>
      </p>
    </form>
    <div role="status">
      {#if data.diagnosis}
        <p class="notice">{data.diagnosis.cause} {data.diagnosis.next}</p>
      {/if}
    </div>
    {#if data.profile}
      {#each [['Too much water looks like', data.profile.overwatered], ['Too little water looks like', data.profile.underwatered]] as const as [label, signs] (label)}
        <h3>{label}</h3>
        <ul>
          {#each signs as sign, i (i)}
            <li>{sign}</li>
          {/each}
        </ul>
      {/each}
    {/if}
  </section>

  <section class="card">
    <h2>History</h2>
    {#snippet log(some: typeof days)}
      <dl class="log">
        {#each some as [date, events] (date)}
          <dt>{whenDay(date, data.today)}</dt>
          <dd>{events.join(', ')}</dd>
        {/each}
      </dl>
    {/snippet}
    {#if days.length}
      {@render log(days.slice(0, RECENT_DAYS))}
    {:else}
      <p>Nothing yet.</p>
    {/if}
    {#if days.length > RECENT_DAYS}
      <details>
        <summary>Older</summary>
        {@render log(days.slice(RECENT_DAYS))}
      </details>
    {/if}
  </section>

  <section class="card">
    <h2>About this species</h2>
    {#if data.profile}
      <dl>
        <dt>Common name</dt>
        <dd>{data.profile.commonName}</dd>
        <dt>Light</dt>
        <dd>{data.profile.light}</dd>
        <dt>Tips</dt>
        <dd>{data.profile.tips}</dd>
        <dt>Sources</dt>
        <dd>
          <ul>
            {#each data.profile.sources as source (source.url)}
              <li>
                <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- another site -->
                <a class="alone" href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
              </li>
            {/each}
          </ul>
        </dd>
      </dl>
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- speciesPath resolves -->
      <p><a class="alone" href={speciesPath(data.profile.species)}>Edit this profile</a></p>
    {:else}
      <p>I don't know this species yet. <a href={resolve('/research')}>Do the research</a></p>
    {/if}
  </section>
</div>

<style>
  .top > :first-child {
    margin-bottom: 1.25rem;
  }
  .symptoms {
    display: grid;
    gap: 0.9rem;
  }
  @media (min-width: 48rem) {
    .top {
      display: grid;
      grid-template: auto 1fr / 1fr 1fr;
      gap: 0 1.5rem;
    }
    /* Beside the photo and the facts under it. On a phone it comes between them. */
    .care {
      grid-area: 1 / 2 / 3 / 3;
    }
    .top > * {
      min-width: 0;
    }
    .more {
      columns: 2;
      column-gap: 1.5rem;
    }
    .more > * {
      break-inside: avoid;
    }
  }
</style>
