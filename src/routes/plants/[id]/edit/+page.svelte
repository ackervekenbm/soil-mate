<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import PlantForm from '#lib/components/PlantForm.svelte'
  import type { PageProps } from './$types'

  let { data, form }: PageProps = $props()
</script>

<svelte:head>
  <title>Edit {data.name} · Soil Mate</title>
</svelte:head>

<div class="narrow">
  <h1>Edit {data.name}</h1>
  <p><a class="alone" href={resolve('/plants/[id]', { id: String(data.id) })}>Back to {data.name}</a></p>
  <PlantForm
    values={form?.values ?? data.values}
    errors={form?.errors}
    species={data.species}
    button="Save"
    savedDripMl={data.values.dripMl}
  />

  <details>
    <summary>Delete {data.name}</summary>
    <p>This also deletes its history and photo, and can't be undone.</p>
    <form method="POST" action="{resolve('/plants/[id]', { id: String(data.id) })}?/delete">
      <button class="danger">Yes, delete {data.name}</button>
    </form>
  </details>
</div>
