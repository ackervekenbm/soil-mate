<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'
  import type { Suggestion } from '#lib/server/plantnet.ts'

  interface Props {
    photos: File[]
    onpick: (suggestion: Suggestion) => void
  }
  let { photos, onpick }: Props = $props()

  const NOT_SURE = 'Not sure about this one, try a photo of a single leaf or flower.'
  let busy = $state(false)
  let message = $state('')
  let suggestions = $state.raw<Suggestion[]>([])

  async function ask() {
    busy = true
    message = ''
    suggestions = []
    const body = new FormData()
    for (const photo of photos) body.append('images', photo)
    try {
      const response = await fetch(resolve('/identify'), { method: 'POST', body })
      const answer = await response.json()
      if (response.ok) {
        suggestions = answer.suggestions
        if (!(suggestions[0]?.score >= 0.2)) message = NOT_SURE
      } else {
        message = answer.message
      }
    } catch {
      message = 'Identification is unavailable, type the name instead'
    }
    busy = false
  }
</script>

<p>
  <button type="button" onclick={ask} disabled={busy || !photos.length}>Find out what it is</button><br />
  Your photos are sent to Pl@ntNet to be recognised.
</p>
<div role="status">
  {#if busy}
    <p>Looking…</p>
  {/if}
  {#if message}
    <p class="notice">{message}</p>
  {/if}
  {#if suggestions.length}
    <p>Tap the one that looks right, or type the species yourself.</p>
    <ul role="list">
      {#each suggestions as suggestion (suggestion)}
        <li>
          <button type="button" onclick={() => onpick(suggestion)}>
            {suggestion.commonName ?? 'No common name'}
            (<i>{suggestion.species}</i>), {Math.round(suggestion.score * 100)}% match
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</div>

<style>
  p button {
    margin-bottom: 0.5rem;
  }
  ul {
    display: grid;
    gap: 0.6rem;
    padding: 0;
    list-style: none;
  }
  li button {
    width: 100%;
    text-align: left;
  }
</style>
