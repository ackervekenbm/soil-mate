<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import type { Answer } from '#lib/server/answer.ts'

  let { plant, answers }: { plant: { id: number; nextCheck: string | null }; answers: Answer[] } = $props()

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
  {#each answers as answer (answer)}
    <button name="answer" value={answer}>{LABELS[answer]}</button>
  {/each}
</form>
