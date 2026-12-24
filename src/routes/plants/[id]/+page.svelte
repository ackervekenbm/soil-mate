<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import { resolve } from '$app/paths'
  import AnswerButtons from '#lib/components/AnswerButtons.svelte'
  import PhotoInput from '#lib/components/PhotoInput.svelte'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import { niceDate } from '#lib/care/dates.ts'
  import { SYMPTOMS } from '#lib/care/symptoms.ts'
  import { speciesPath } from '#lib/speciesPath.ts'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()

  let plant = $derived(data.plant)
  let awaiting = $derived(data.due && plant.awaitingWater)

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

<h1>{plant.name}</h1>
<p>{plant.species}, {plant.room}</p>
<PlantPhoto id={plant.id} name={plant.name} version={data.photo} />
<p><a href={resolve('/plants/[id]/edit', { id: String(plant.id) })}>Edit</a></p>

{#if form?.message}
  <p role="status" style="white-space: pre-line">{form.message}</p>
{/if}

<dl>
  <dt>Next check</dt>
  <dd>{plant.nextCheck ? niceDate(plant.nextCheck) : 'waiting for research'}</dd>
  <dt>Water each time</dt>
  <dd>about {data.amount} ml (a starting point, not an exact number)</dd>
  <dt>Last watered</dt>
  <dd>{plant.lastWatered ? niceDate(plant.lastWatered) : 'not yet'}</dd>
  <dt>Last fed</dt>
  <dd>{plant.lastFed ? niceDate(plant.lastFed) : 'not yet'}</dd>
</dl>

<!-- The answer to "still wet" already ends with the warning. -->
{#if data.warning && !form?.message?.includes(data.warning)}
  <p style="white-space: pre-line">{data.warning}</p>
{/if}

<div id="plant-{plant.id}">
  {#if data.wateredToday}
    <p>You watered it today.</p>
  {/if}
  {#if data.profile && data.due}
    <h2>Check it today</h2>
    {#if !awaiting}
      <p>{data.profile.check}</p>
    {:else if !data.wateredToday}
      <p>Water it like this, then tap Watered:</p>
      <p style="white-space: pre-line">{data.watering?.steps}</p>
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
  {/if}
  {#if data.profile && !awaiting && !data.wateredToday}
    <h2>If you water it now</h2>
    {#if !data.due}
      <p>Only if the soil is dry: {data.profile.check}</p>
    {/if}
    <p style="white-space: pre-line">{data.watering?.steps}</p>
    <AnswerButtons {plant} watering={data.watering} answers={['watered']} />
  {/if}
</div>

<h2 id="symptoms">Something looks wrong?</h2>
<form action="#symptoms">
  <p>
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
{#if data.diagnosis}
  <p role="status">{data.diagnosis.cause} {data.diagnosis.next}</p>
{/if}
{#if data.profile}
  <p>Too much water, for this species: {data.profile.overwatered.join(', ')}</p>
  <p>Too little water: {data.profile.underwatered.join(', ')}</p>
{/if}

<h2>History</h2>
<ul>
  {#each data.history as event, i (i)}
    <li>{niceDate(event.date)}: {event.kind === 'watered' ? `Watered with ${event.ml} ml` : EVENTS[event.kind]}</li>
  {:else}
    <li>Nothing yet.</li>
  {/each}
</ul>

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
            <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a>
          </li>
        {/each}
      </ul>
    </dd>
  </dl>
  <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- speciesPath resolves -->
  <p><a href={speciesPath(data.profile.species)}>Edit this profile</a></p>
{:else}
  <p>I don't know this species yet. <a href={resolve('/research')}>Do the research</a></p>
{/if}

<h2>Photo</h2>
{#if form?.photoError}
  <p role="alert">{form.photoError}</p>
{/if}
<form method="POST" action="?/photo" enctype="multipart/form-data" {@attach enhance()}>
  <PhotoInput label={data.photo ? 'Replace the photo' : 'Add a photo'} required />
  <p><button>Save the photo</button></p>
</form>

<h2>Delete</h2>
<details>
  <summary>Delete {plant.name}</summary>
  <p>This also deletes its history and photo, and can't be undone.</p>
  <form method="POST" action="?/delete">
    <button>Yes, delete {plant.name}</button>
  </form>
</details>
