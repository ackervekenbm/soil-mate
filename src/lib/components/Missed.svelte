<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import AnswerButtons from './AnswerButtons.svelte'
  import SaveForm from './SaveForm.svelte'
  import type { Watering } from '#lib/care/schedule.ts'

  interface Props {
    plant: { id: number; name: string; nextCheck: string | null }
    missed: { date: string; day: string; watering: Watering; undo: number | null }
  }
  let { plant, missed }: Props = $props()
</script>

<p>You found it dry on {missed.day}. Did you water it then?</p>
<AnswerButtons {plant} watering={missed.watering} answers={['wateredThen']} then={missed} />
{#if missed.undo}
  <div>
    <SaveForm action="?/answer#plant-{plant.id}">
      <input type="hidden" name="plantId" value={plant.id} />
      <input type="hidden" name="eventId" value={missed.undo} />
      <button name="answer" value="undo">No, I tapped that by mistake</button>
    </SaveForm>
  </div>
{/if}

<style>
  div {
    margin-bottom: 1rem;
  }
</style>
