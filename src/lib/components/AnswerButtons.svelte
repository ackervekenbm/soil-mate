<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import type { Watering } from '#lib/care/schedule.ts'
  import type { Answer } from '#lib/server/answer.ts'

  interface Props {
    plant: { id: number; nextCheck: string | null }
    answers: Answer[]
    watering?: Watering | null // what the page says, posted with "Watered"
  }
  let { plant, answers, watering }: Props = $props()

  const LABELS: Record<Answer, string> = {
    dry: 'Dry',
    boneDry: 'Bone dry',
    stillWet: 'Still wet',
    later: 'Later',
    watered: 'Watered',
  }
</script>

<!-- The anchor keeps the plant in view without JavaScript. -->
<form method="POST" action="?/answer#plant-{plant.id}" {@attach enhance()}>
  <input type="hidden" name="plantId" value={plant.id} />
  <input type="hidden" name="checkDate" value={plant.nextCheck} />
  {#if watering && answers.includes('watered')}
    <input type="hidden" name="feed" value={String(watering.feed)} />
    <input type="hidden" name="top" value={String(watering.top)} />
    <input type="hidden" name="ml" value={watering.ml} />
  {/if}
  {#each answers as answer (answer)}
    <button class={answer} name="answer" value={answer}>{LABELS[answer]}</button>
  {/each}
</form>

<style>
  form {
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
  .watered {
    grid-column: 1 / -1;
    background: var(--leaf);
    color: var(--on-leaf);
  }
</style>
