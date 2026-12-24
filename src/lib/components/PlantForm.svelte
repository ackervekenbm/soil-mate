<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import type { PlantValues } from '#lib/server/plants.ts'

  interface Props {
    values: PlantValues
    errors?: string[]
    species: string[]
    button: string
    savedDripMl?: string // the plant's slow drip as stored
  }
  let { values, errors, species, button, savedDripMl = '' }: Props = $props()
</script>

{#if errors}
  <p role="alert">Not saved yet. Change this and try again:</p>
  <ul>
    {#each errors as message (message)}
      <li>{message}</li>
    {/each}
  </ul>
{/if}

<form method="POST" {@attach enhance()}>
  <p><label>Name you give this plant <input name="name" maxlength="60" required value={values.name} /></label></p>
  <p>
    <label>Species <input name="species" list="species" maxlength="200" required value={values.species} /></label>
    Not sure? Type the name on the label, or a guess.
  </p>
  <datalist id="species">
    {#each species as name (name)}
      <option value={name}></option>
    {/each}
  </datalist>
  <p><label>Room <input name="room" maxlength="60" required value={values.room} /></label></p>
  <p>
    <label>Pot size: cm across the top <input name="potCm" inputmode="decimal" required value={values.potCm} /></label>
  </p>
  <p>
    <label>
      Pot material
      <select name="material" value={values.material}>
        <option value="plastic">Plastic</option>
        <option value="glazed">Glazed (shiny) pottery</option>
        <option value="terracotta">Terracotta (bare clay)</option>
      </select>
    </label>
  </p>
  <p>
    <label><input name="drainage" type="checkbox" checked={values.drainage} /> The pot has a hole in the bottom</label>
  </p>
  <p>
    <label>
      Light where it stands
      <select name="light" value={values.light}>
        <option value="low">Low: far from a window</option>
        <option value="medium">Medium: near a window</option>
        <option value="bright">Bright: right by a sunny window</option>
      </select>
    </label>
  </p>
  <p>
    <label>Height in cm, if you like <input name="heightCm" inputmode="decimal" value={values.heightCm} /></label>
  </p>
  <p>
    <label>
      How you water it
      <select name="method" value={values.method}>
        <option value="top">From the top: pour on the soil</option>
        <option value="saucer">Through the saucer: the pot soaks it up</option>
      </select>
    </label>
    The saucer only works if the pot has a hole in the bottom.
  </p>
  <input type="hidden" name="savedDripMl" value={savedDripMl} />
  <fieldset>
    <legend>Slow drip</legend>
    <p>
      <label>
        <input name="drip" type="checkbox" checked={values.drip} />
        It has a slow drip: a bulb or spike that you fill with water
      </label>
    </p>
    <p>
      <label>It holds (ml) <input name="dripMl" inputmode="numeric" value={values.dripMl} /></label>
      Not sure? Fill it once from a measuring cup and see how much goes in.
    </p>
  </fieldset>
  <p><button>{button}</button></p>
</form>
