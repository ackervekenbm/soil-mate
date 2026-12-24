<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import AnswerButtons from './AnswerButtons.svelte'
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
  <form method="POST" action="?/answer#plant-{plant.id}" {@attach enhance()}>
    <input type="hidden" name="plantId" value={plant.id} />
    <input type="hidden" name="eventId" value={missed.undo} />
    <button name="answer" value="undo">No, I tapped that by mistake</button>
  </form>
{/if}

<style>
  form {
    margin-bottom: 1rem;
  }
</style>
