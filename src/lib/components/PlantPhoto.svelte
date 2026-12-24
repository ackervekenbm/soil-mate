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
    src="{resolve('/plants/[id]/photo', { id: String(id) })}?v={version}"
    alt="Photo of {name}"
    width={small ? 64 : undefined}
    height={small ? 64 : undefined}
    style={small ? 'object-fit: cover' : 'max-width: 100%; max-height: 60vh'}
  />
{/if}
