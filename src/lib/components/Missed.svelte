<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import AnswerButtons from './AnswerButtons.svelte'
  import type { Watering } from '#lib/care/schedule.ts'

  interface Props {
    plant: { id: number; name: string; nextCheck: string | null }
    missed: { date: string; day: string; watering: Watering }
  }
  let { plant, missed }: Props = $props()
</script>

<p>You found it dry on {missed.day}. Did you water it then?</p>
<AnswerButtons {plant} watering={missed.watering} answers={['wateredThen']} then={missed} />
