<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import type { HTMLFormAttributes } from 'svelte/elements'
  import { enhance } from '$app/forms'
  import { page } from '$app/state'
  import { focusOn } from '#lib/focusOn.ts'
  import { saveOnce } from '#lib/saveOnce.ts'

  interface Props extends HTMLFormAttributes {
    element?: HTMLFormElement
    saved?: () => void // after the page shows the answer
  }
  let { element = $bindable(), saved, children, ...attributes }: Props = $props()

  let problem = $state('')
  let slow = $state(false)
  // New data, after another form was saved: an old failure is no longer news.
  $effect(() => {
    void page.data
    problem = ''
  })
  const submit = saveOnce(
    (text) => (problem = text),
    () => saved?.(),
    (on) => (slow = on),
  )
</script>

<form method="POST" {...attributes} bind:this={element} {@attach enhance(submit)}>
  {@render children?.()}
  <div role="status">
    {#if slow}<p class="quiet" {@attach (text) => text.scrollIntoView({ block: 'nearest' })}>Saving…</p>{/if}
  </div>
  {#if problem}
    <p class="notice alert" role="alert" tabindex="-1" {@attach focusOn(problem)}>{problem}</p>
  {/if}
</form>

<style>
  .quiet {
    margin: 1rem 0 0;
  }
  .notice {
    margin-top: 1rem;
    font-size: 1.0625rem; /* not the size of a hint */
  }
</style>
