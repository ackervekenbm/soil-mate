<!-- Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
     SPDX-License-Identifier: AGPL-3.0-or-later -->

<script lang="ts">
  import { enhance } from '$app/forms'
  import { resolve } from '$app/paths'
  import { showStyle, STYLES, styleOf } from '#lib/styles.ts'

  // `welcome`: on the first screen of an empty app, so a new user finds the styles.
  let { chosen, welcome = false }: { chosen: string; welcome?: boolean } = $props()

  let message = $state('')
</script>

<form
  class="card"
  method="POST"
  action="{resolve('/settings')}?/style"
  {@attach enhance(({ formElement, formData }) => ({ result }) => {
    message = result.type === 'success' ? '' : 'Not saved. Check your connection and try again.'
    // Saves can overtake each other when you go through the list quickly: the last one must be what you see.
    if (!message && new FormData(formElement).get('style') !== formData.get('style')) formElement.requestSubmit()
  })}
>
  <fieldset>
    <legend><h2>{welcome ? 'Pick a style' : 'Style'}</h2></legend>
    {#each STYLES as style (style.id)}
      <label>
        <input
          type="radio"
          name="style"
          value={style.id}
          checked={style.id === chosen}
          onchange={(event) => {
            showStyle(styleOf(style.id))
            event.currentTarget.form?.requestSubmit()
          }}
        />
        <span
          class="swatch"
          aria-hidden="true"
          style:--light={style.ground[0]}
          style:--dark={style.ground[1]}
          style:--on-light={style.accent[0]}
          style:--on-dark={style.accent[1]}
        ></span>
        <span>{style.label}<small>{style.hint}</small></span>
      </label>
    {/each}
  </fieldset>
  <p class="hint">
    {welcome ? 'You can change it later in Settings.' : 'Only on this device. Light or dark follows your device.'}
  </p>
  <noscript><button>Save</button></noscript>
  <div role="status" class={message && 'notice alert'}>
    {#if message}
      <p>{message}</p>
      <!-- Choosing the same style again would send nothing: it is already chosen. -->
      <button>Try again</button>
    {/if}
  </div>
</form>

<style>
  fieldset {
    margin: 0 0 0.5rem;
    padding: 0;
    border: 0;
  }
  legend {
    padding: 0;
  }
  h2,
  .hint {
    margin: 0;
  }
  label {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem 0.8rem;
    min-height: 3.5rem;
    margin: 0;
    padding-block: 0.3rem;
    cursor: pointer;
  }
  input {
    flex: none;
    width: 1.5rem;
    min-height: 0;
    height: 1.5rem;
    margin: 0;
    accent-color: var(--leaf);
  }
  /* Half light, half dark, each with a dot of its main colour */
  .swatch {
    flex: none;
    width: 4rem;
    height: 2.25rem;
    border: 2px solid var(--line);
    border-radius: var(--wobble);
    background:
      radial-gradient(circle at 25% 50%, var(--on-light) 0.5rem, transparent 0.55rem),
      radial-gradient(circle at 75% 50%, var(--on-dark) 0.5rem, transparent 0.55rem),
      linear-gradient(90deg, var(--light) 50%, var(--dark) 50%);
    forced-color-adjust: none;
  }
  .swatch + span {
    flex: 1 1 7.5rem;
    min-width: 0;
  }
  small {
    display: block;
    color: var(--quiet);
    font-size: 0.95rem;
    font-weight: 400;
  }
  .notice,
  button {
    margin-top: 1rem;
  }
  .notice p {
    margin: 0;
    color: inherit;
  }
</style>
