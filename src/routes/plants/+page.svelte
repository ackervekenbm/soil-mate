<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import PlantPhoto from '#lib/components/PlantPhoto.svelte'
  import { niceDate } from '#lib/care/dates.ts'
  import type { PageProps } from './$types'

  let { data }: PageProps = $props()
</script>

<svelte:head>
  <title>Plants · Soil Mate</title>
</svelte:head>

<h1>Plants</h1>
<p><a href={resolve('/plants/new')}>Add a plant</a></p>

<ul>
  {#each data.plants as plant (plant.id)}
    <li>
      <PlantPhoto id={plant.id} name={plant.name} version={plant.photo} small />
      <a href={resolve('/plants/[id]', { id: String(plant.id) })}>{plant.name}</a>
      ({plant.species}, {plant.room}):
      {plant.nextCheck ? `next check ${niceDate(plant.nextCheck)}` : 'needs research'}
    </li>
  {:else}
    <li>No plants yet.</li>
  {/each}
</ul>
