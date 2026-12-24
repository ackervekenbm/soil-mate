<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import { whenDay } from '#lib/care/dates.ts'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()
</script>

<svelte:head>
  <title>Plants · Soil Mate</title>
</svelte:head>

<div class="head">
  <h1>Plants</h1>
  <a class="button main" href={resolve('/plants/new')}>Add a plant</a>
</div>

<ul role="list">
  {#each data.plants as plant (plant.id)}
    <li class="card">
      <PlantPhoto id={plant.id} name={plant.name} version={plant.photo} small />
      <div>
        <a href={resolve('/plants/[id]', { id: String(plant.id) })}>{plant.name}</a>
        <span class="quiet">{plant.species}, {plant.room}</span>
        {#if plant.nextCheck === null}
          <span>Needs research</span>
        {:else if plant.nextCheck <= data.today}
          <span><strong>Check it today</strong></span>
        {:else}
          <span>Next check {whenDay(plant.nextCheck, data.today)}</span>
        {/if}
      </div>
    </li>
  {:else}
    <li>No plants yet.</li>
  {/each}
</ul>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr));
    gap: 1rem;
    padding: 0;
    list-style: none;
  }
  .card {
    position: relative;
    display: flex;
    align-items: center;
    gap: 1rem;
    margin: 0;
    padding: 0.8rem;
  }
  li div {
    min-width: 0;
  }
  span {
    display: block;
    font-size: 0.95rem;
  }
  a:not(.button) {
    color: inherit;
    font: 700 1.2rem/1.3 var(--rounded);
  }
  /* The whole card is the link. */
  li a::after {
    content: '';
    position: absolute;
    inset: 0;
  }
</style>
