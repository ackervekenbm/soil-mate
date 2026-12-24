<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import { focusOn } from '#lib/focusOn.ts'

  interface Props {
    message: string | undefined
    result: unknown // the form's answer: every new one brings the message into view
    plantId?: number
    eventId?: number | null // the answer that can still be undone
  }
  let { message, result, plantId, eventId }: Props = $props()
</script>

<div role="status">
  {#if message || eventId}
    <div class={message ? 'notice' : 'quiet'} tabindex="-1" {@attach focusOn(message && result)}>
      <p class="lines">{message ?? 'Tapped the wrong answer today?'}</p>
      {#if eventId}
        <form method="POST" action="?/answer#plant-{plantId}" {@attach enhance()}>
          <input type="hidden" name="plantId" value={plantId} />
          <input type="hidden" name="eventId" value={eventId} />
          <button name="answer" value="undo">Undo</button>
        </form>
      {/if}
    </div>
  {/if}
</div>

<style>
  .quiet {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 1rem;
    margin-bottom: 1.25rem;
  }
  .quiet p {
    margin: 0;
  }
  p {
    margin-bottom: 0.75rem;
  }
  p:last-child {
    margin-bottom: 0;
  }
</style>
