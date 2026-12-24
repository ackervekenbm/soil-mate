<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { focusOn } from '#lib/focusOn.ts'

  // `result` is the form's answer: every new one brings the message into view.
  let { message, result }: { message: string | undefined; result: unknown } = $props()
</script>

<div role="status">
  {#if message}
    <p class="notice lines" tabindex="-1" {@attach focusOn(result)}>{message}</p>
  {/if}
</div>
