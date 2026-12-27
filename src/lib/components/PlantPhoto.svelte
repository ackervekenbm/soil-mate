<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { resolve } from '$app/paths'

  interface Props {
    id: number
    name: string
    version: number | null // null: no photo
    small?: boolean
  }
  let { id, name, version, small = false }: Props = $props()
</script>

{#if version}
  <img
    class={{ small }}
    src="{resolve('/plants/[id]/photo', { id: String(id) })}?v={version}"
    alt="Photo of {name}"
  />
{:else}
  <svg class={{ small }} viewBox="0 0 120 100" aria-hidden="true">
    <path d="M60 64Q58 44 60 30M60 52Q44 52 40 38M60 46Q76 46 82 30" fill="none" />
    <path class="leaf" d="M60 32Q48 18 60 6Q72 18 60 32ZM41 40Q24 40 22 24Q40 24 41 40ZM81 32Q80 16 98 14Q98 32 81 32Z" />
    <path class="pot" d="M38 62H82L76 92H44Z" />
    <path d="M53 73V75M67 73V75M56 81Q60 85 64 81" fill="none" />
  </svg>
{/if}

<style>
  img,
  svg {
    display: block;
    width: 100%;
    aspect-ratio: 4 / 3;
    border: 2px solid var(--line);
    border-radius: var(--wobble);
    background: var(--wet);
    object-fit: cover;
  }
  svg {
    aspect-ratio: 5 / 2;
    padding: 0.5rem;
    stroke: var(--ink);
    stroke-width: 3.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .small {
    flex: none;
    width: 5rem;
    height: 5rem;
    aspect-ratio: 1;
  }
  svg.small {
    padding: 0.15rem;
  }
  .leaf {
    fill: var(--plant);
  }
  .pot {
    fill: var(--bone-dry);
  }
</style>
