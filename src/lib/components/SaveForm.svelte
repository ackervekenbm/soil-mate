<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import type { HTMLFormAttributes } from 'svelte/elements'
  import { enhance } from '$app/forms'
  import { focusOn } from '#lib/focusOn.ts'
  import { saveOnce } from '#lib/saveOnce.ts'

  interface Props extends HTMLFormAttributes {
    element?: HTMLFormElement
    saved?: () => void // after the page shows the answer
  }
  let { element = $bindable(), saved, children, ...attributes }: Props = $props()

  let problem = $state('')
  const submit = saveOnce(
    (text) => (problem = text),
    () => saved?.(),
  )
</script>

<form method="POST" {...attributes} bind:this={element} {@attach enhance(submit)}>
  {@render children?.()}
  {#if problem}
    <p class="notice alert" role="alert" tabindex="-1" {@attach focusOn(problem)}>{problem}</p>
  {/if}
</form>

<style>
  .notice {
    margin-top: 1rem;
    font-size: 1.0625rem; /* not the size of a hint */
  }
</style>
