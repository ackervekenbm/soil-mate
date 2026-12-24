<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import { resolve } from '$app/paths'
  import AnswerButtons from '#lib/components/AnswerButtons.svelte'
  import Answered from '#lib/components/Answered.svelte'
  import Missed from '#lib/components/Missed.svelte'
  import PhotoInput from '#lib/components/PhotoInput.svelte'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import Steps from '#lib/components/Steps.svelte'
  import { focusOn } from '#lib/focusOn.ts'
  import { niceDate } from '#lib/care/dates.ts'
  import { amount } from '#lib/care/schedule.ts'
  import { SYMPTOMS } from '#lib/care/symptoms.ts'
  import { speciesPath } from '#lib/speciesPath.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  let plant = $derived(data.plant)
  let awaiting = $derived(data.due && data.dryToday)

  const EVENTS = {
    dry: 'Soil was dry',
    boneDry: 'Soil was bone dry',
    stillWet: 'Still wet, not watered',
    fed: 'Fed with plant food',
  }
</script>

<svelte:head>
  <title>{plant.name} · Soil Mate</title>
</svelte:head>

<div class="top">
  <div>
    <h1>{plant.name}</h1>
    <p class="quiet">{plant.species}, {plant.room}</p>
    <PlantPhoto id={plant.id} name={plant.name} version={data.photo} />
    <p class="edit"><a class="button" href={resolve('/plants/[id]/edit', { id: String(plant.id) })}>Edit</a></p>
  </div>

  <div>
    <!-- The anchor of the answer forms: what they answer belongs inside it. -->
    <div id="plant-{plant.id}">
      <Answered message={form?.message} result={form} plantId={plant.id} eventId={form?.message ? data.undo : null} />
      <!-- The answer to "still wet" already ends with the warning. -->
      {#if data.warning && !form?.message?.includes(data.warning)}
        <p class="notice lines">{data.warning}</p>
      {/if}
      {#if data.wateredToday}
        <p>You watered it today.</p>
      {/if}
      {#if data.profile && data.due}
        <section class="card">
          <h2>Check it today</h2>
          {#if !awaiting}
            {#if data.missed}
              <Missed {plant} missed={data.missed} />
            {/if}
            <p class="question">{data.profile.check}</p>
          {:else if !data.wateredToday}
            <p>Water it like this, then tap Watered:</p>
            <Steps steps={data.watering?.steps ?? ''} />
          {/if}
          <AnswerButtons
            {plant}
            watering={data.watering}
            answers={!awaiting
              ? ['dry', 'boneDry', 'stillWet', 'later']
              : data.wateredToday
                ? ['stillWet', 'later']
                : ['watered', 'stillWet', 'later']}
          />
        </section>
      {/if}
      {#if data.missed && !data.due}
        <section class="card">
          <Missed {plant} missed={data.missed} />
        </section>
      {/if}
      {#if data.profile && !data.due && !data.wateredToday}
        <section class="card">
          <h2>If you water it now</h2>
          <p>Only if the soil is dry: {data.profile.check}</p>
          <Steps steps={data.watering?.steps ?? ''} />
          <AnswerButtons {plant} watering={data.watering} answers={['watered']} />
        </section>
      {/if}
      <!-- Without an answer to stand beside, Undo stays out of the way of the steps. -->
      {#if !form?.message}
        <Answered message={undefined} result={null} plantId={plant.id} eventId={data.undo} />
      {/if}
    </div>

    <dl class="card">
      <dt>Next check</dt>
      <dd>
        {#if plant.nextCheck}
          {niceDate(plant.nextCheck)}
        {:else}
          <a class="alone" href={resolve('/research')}>waiting for research</a>
        {/if}
      </dd>
      <dt>Water each time</dt>
      <dd>about {amount(data.amount)} (a starting point, not an exact number)</dd>
      <dt>Last watered</dt>
      <dd>{plant.lastWatered ? niceDate(plant.lastWatered) : 'not yet'}</dd>
      <dt>Last fed</dt>
      <dd>{plant.lastFed ? niceDate(plant.lastFed) : 'not yet'}</dd>
    </dl>
  </div>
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
      <p>Too much water, for this species: {data.profile.overwatered.join(', ')}</p>
      <p>Too little water: {data.profile.underwatered.join(', ')}</p>
    {/if}
  </section>

  <section class="card">
    <h2>History</h2>
    <ul>
      {#each data.history as event, i (i)}
        <li>{niceDate(event.date)}: {event.kind === 'watered' ? `Watered with ${amount(event.ml!)}` : EVENTS[event.kind]}</li>
      {:else}
        <li>Nothing yet.</li>
      {/each}
    </ul>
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

  <section class="card">
    <h2 id="photo">Photo</h2>
    {#if form?.photoError}
      <p class="notice alert" role="alert" tabindex="-1" {@attach focusOn(form)}>{form.photoError}</p>
    {/if}
    <form method="POST" action="?/photo#photo" enctype="multipart/form-data" {@attach enhance()}>
      <PhotoInput label={data.photo ? 'Replace the photo' : 'Add a photo'} required />
      <p><button>Save the photo</button></p>
    </form>
  </section>

  <section class="card">
    <h2>Delete</h2>
    <details>
      <summary>Delete {plant.name}</summary>
      <p>This also deletes its history and photo, and can't be undone.</p>
      <form method="POST" action="?/delete">
        <button class="danger">Yes, delete {plant.name}</button>
      </form>
    </details>
  </section>
</div>

<style>
  .edit {
    margin: 0.75rem 0 1rem;
  }
  .symptoms {
    display: grid;
    gap: 0.9rem;
  }
  @media (min-width: 48rem) {
    .top {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1.5rem;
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
