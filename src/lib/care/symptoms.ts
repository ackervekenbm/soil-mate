// Copyright © 2026 Bram Van Den Ackerveken (https://github.com/ackervekenbm)
// SPDX-License-Identifier: AGPL-3.0-or-later

export const SYMPTOMS = {
  yellow: 'Yellow leaves',
  droopy: 'Drooping',
  brownTips: 'Brown tips',
  mushy: 'Mushy stem',
}
export type Symptom = keyof typeof SYMPTOMS
export type Soil = 'wet' | 'dry'

interface Diagnosis {
  cause: string
  next: string
}

const ROT: Diagnosis = {
  cause: 'Rot, usually from too much water.',
  next: 'Take the plant out of its pot and check the roots. Cut off the brown, soft parts and repot in fresh, dry soil.',
}

const DIAGNOSES: Record<Symptom, Record<Soil, Diagnosis>> = {
  yellow: {
    wet: {
      cause: 'Too much water.',
      next: "Don't water. Wait until the soil check says the plant needs it.",
    },
    dry: {
      cause: 'Probably too long without water.',
      next: 'Water it in two slow rounds, then watch whether new leaves stay green.',
    },
  },
  droopy: {
    wet: {
      cause: "Too much water: soggy roots can't drink.",
      next: "Don't water. Empty the saucer and let the soil dry.",
    },
    dry: { cause: 'Thirsty.', next: 'Water it in two slow rounds, so the dry soil can soak it up.' },
  },
  brownTips: {
    wet: {
      cause: 'Probably roots that stay wet for too long.',
      next: "Don't water, and check that water can run out of the pot.",
    },
    dry: {
      cause: 'Dry air, or soil that has been dry for too long.',
      next: 'Water it, and move it away from heaters.',
    },
  },
  mushy: { wet: ROT, dry: ROT },
}

/** The likely cause of a symptom and what to do about it. */
export const diagnose = (symptom: Symptom, soil: Soil): Diagnosis => DIAGNOSES[symptom][soil]
