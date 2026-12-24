<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  let { steps }: { steps: string } = $props() // one per line
</script>

<!-- role: Safari does not call a list without bullets a list. -->
<ul role="list">
  {#each steps.split('\n') as step (step)}
    <li>{step}</li>
  {/each}
</ul>

<style>
  ul {
    padding: 0;
    list-style: none;
  }
  li {
    position: relative;
    padding: 0.3rem 0 0.3rem 2.4rem;
  }
  /* How much: read from across the room, with the can in your hand */
  li:first-child {
    padding-top: 0;
    font: 700 1.5rem/1.25 var(--rounded);
  }
  /* A drop of water */
  li::before {
    content: '';
    position: absolute;
    top: 0.7rem;
    left: 0.65rem;
    width: 0.75rem;
    height: 0.75rem;
    border: 2px solid var(--line);
    border-radius: 0 50% 50% 50%;
    background: var(--wet);
    rotate: 45deg;
  }
  li:first-child::before {
    top: 0.4rem;
    left: 0.3rem;
    width: 1.4rem;
    height: 1.4rem;
  }
</style>
