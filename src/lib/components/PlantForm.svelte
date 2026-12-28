<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import Identify from '#lib/components/Identify.svelte'
  import PhotoInput from '#lib/components/PhotoInput.svelte'
  import SaveForm from '#lib/components/SaveForm.svelte'
  import { focusOn } from '#lib/focusOn.ts'
  import type { Suggestion } from '#lib/server/plantnet.ts'
  import type { PlantValues } from '#lib/server/plants.ts'

  interface Props {
    values: PlantValues
    errors?: string[]
    species: string[]
    button: string
    savedDripMl?: string // the plant's slow drip as stored
    canIdentify?: boolean // given on the add form only
    sendKey?: string // the same when the add form is sent again
  }
  let { values, errors, species, button, savedDripMl = '', canIdentify, sendKey }: Props = $props()

  let adding = $derived(canIdentify !== undefined)
  let photos = $state.raw<File[]>([])
  let form = $state<HTMLFormElement>()

  function pick({ species, commonName }: Suggestion) {
    const field = (name: string) => form!.elements.namedItem(name) as HTMLInputElement
    field('species').value = species
    if (!field('name').value.trim()) field('name').value = (commonName ?? species).slice(0, 60)
  }
</script>

{#if errors}
  <div class="notice alert" tabindex="-1" {@attach focusOn(errors)}>
    <p role="alert">Not saved yet. Change this and try again:</p>
    <ul>
      {#each errors as message (message)}
        <li>{message}</li>
      {/each}
    </ul>
  </div>
{/if}

<SaveForm enctype="multipart/form-data" bind:element={form}>
  {#if sendKey}
    <input type="hidden" name="key" value={sendKey} />
  {/if}
  <PhotoInput
    label={adding ? 'Photos, 1 to 3: a close-up of a leaf or flower works best' : 'New photo, if you like'}
    many={adding}
    bind:photos
  />
  {#if canIdentify}
    {#key photos}
      <Identify {photos} onpick={pick} />
    {/key}
  {:else if adding}
    <p>Recognising the plant from its photo needs a free Pl@ntNet key.</p>
  {/if}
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
    <p class="holds">
      <label>It holds (ml) <input name="dripMl" inputmode="numeric" value={values.dripMl} /></label>
      Not sure? Fill it once from a measuring cup and see how much goes in.
    </p>
  </fieldset>
  <p><button class="main">{button}</button></p>
</SaveForm>

<style>
  fieldset:has([name='drip']:not(:checked)) .holds {
    display: none;
  }
</style>
