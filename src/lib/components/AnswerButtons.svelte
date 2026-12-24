<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { tick } from 'svelte'
  import { enhance } from '$app/forms'
  import type { Watering } from '#lib/care/schedule.ts'
  import type { Answer } from '#lib/server/answer.ts'

  interface Props {
    plant: { id: number; name: string; nextCheck: string | null }
    answers: Answer[]
    watering?: Watering | null // what the page says, posted with "Watered"
    then?: { date: string; day: string } // the earlier day that "wateredThen" is about
  }
  let { plant, answers, watering, then }: Props = $props()

  let LABELS: Record<Answer, string> = $derived({
    dry: 'Dry',
    boneDry: 'Bone dry',
    stillWet: 'Still wet',
    later: 'Later',
    watered: 'Watered',
    wateredThen: `Yes, I watered it on ${then?.day}`,
  })

  let group = $state<HTMLElement>()

  // After "Dry" the button is gone and the steps are above it. Other answers put the focus on their message.
  async function keepFocus() {
    await tick()
    if (document.activeElement === document.body) group?.focus({ preventScroll: true })
  }
</script>

<!-- The anchor keeps the plant in view without JavaScript. -->
<form method="POST" action="?/answer#plant-{plant.id}" {@attach enhance(() => async ({ update }) => update().then(keepFocus))}>
  <input type="hidden" name="plantId" value={plant.id} />
  <input type="hidden" name="checkDate" value={plant.nextCheck} />
  {#if watering && answers.some((a) => a === 'watered' || a === 'wateredThen')}
    <input type="hidden" name="feed" value={String(watering.feed)} />
    <input type="hidden" name="top" value={String(watering.top)} />
    <input type="hidden" name="ml" value={watering.ml} />
  {/if}
  {#if then}
    <input type="hidden" name="dryOn" value={then.date} />
  {/if}
  <div role="group" aria-label={plant.name} tabindex="-1" bind:this={group}>
    {#each answers as answer (answer)}
      <button class={answer} name="answer" value={answer}>{LABELS[answer]}</button>
    {/each}
  </div>
</form>

<style>
  div {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }
  button {
    min-height: 4rem;
    color: var(--ink);
    font-size: 1.25rem;
    box-shadow: 2px 3px 0 var(--shadow);
  }
  .dry {
    background: var(--dry);
  }
  .boneDry {
    background: var(--bone-dry);
  }
  .stillWet {
    background: var(--wet);
  }
  .later {
    background: var(--later);
  }
  form:has(.wateredThen) {
    margin-bottom: 1.5rem;
  }
  .watered,
  .wateredThen {
    grid-column: 1 / -1;
    background: var(--leaf);
    color: var(--on-leaf);
  }
</style>
