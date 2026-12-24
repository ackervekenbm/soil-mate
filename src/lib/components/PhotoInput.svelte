<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { onMount } from 'svelte'
  import { resizeImage } from '#lib/resizeImage.ts'

  interface Props {
    label: string
    many?: boolean // up to three, added one camera shot at a time
    required?: boolean
    photos?: File[] // the resized photos now in the input
  }
  let { label, many = false, required = false, photos = $bindable([]) }: Props = $props()

  const MOST = 3
  let input: HTMLInputElement
  let problem = $state('')
  // Without JavaScript one file is posted, which keeps the request small enough.
  let mounted = $state(false)
  onMount(() => {
    mounted = true
    // Chosen before this script was ready, so no change event was heard.
    if (input.files?.length) choose()
  })

  let queue = Promise.resolve()
  let pending = 0

  function choose() {
    const chosen = [...(input.files ?? [])]
    // Holds the form back until the small copies are in the input.
    input.setCustomValidity('Still preparing the photo, one moment.')
    pending++
    queue = queue.then(() => prepare(chosen))
  }

  async function prepare(chosen: File[]) {
    const kept = many ? [...photos] : []
    const room = (many ? MOST : 1) - kept.length
    problem = chosen.length > room ? `At most ${MOST} photos: the rest were left out.` : ''
    for (const file of chosen.slice(0, room)) {
      try {
        kept.push(await resizeImage(file))
      } catch {
        problem = 'That file could not be read as a photo. Try another one.'
      }
    }
    photos = kept
    if (--pending) return
    const files = new DataTransfer()
    for (const photo of photos) files.items.add(photo)
    input.files = files.files
    input.setCustomValidity('')
  }

  // Queued, or a resize still running would bring the photos back.
  function clear() {
    queue = queue.then(() => {
      photos = []
      problem = ''
      input.value = ''
    })
  }

  const preview = (photo: File) => (image: HTMLImageElement) => {
    const url = URL.createObjectURL(photo)
    image.src = url
    return () => URL.revokeObjectURL(url)
  }
</script>

<p>
  <label>
    {label}
    <input
      bind:this={input}
      type="file"
      name="photo"
      accept="image/*"
      multiple={many && mounted}
      {required}
      onchange={choose}
    />
  </label>
</p>
{#if problem}
  <p class="notice alert" role="alert">{problem}</p>
{/if}
{#if many && photos.length}
  <p class="chosen">
    {#each photos as photo, i (photo)}
      <img {@attach preview(photo)} alt="Chosen photo {i + 1}" width="96" height="96" />
    {/each}
    <button type="button" onclick={clear}>Remove the photos</button>
  </p>
{/if}

<style>
  .chosen {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
  }
  img {
    border: 2px solid var(--line);
    border-radius: 0.7rem;
    object-fit: cover;
  }
</style>
