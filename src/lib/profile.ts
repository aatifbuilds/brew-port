import type { Profile } from './types'

/** Defaults for a new person. Quick entry saves these with taste_set: false; the taste quiz fills them in. */
export const NEW_PROFILE: Omit<Profile, 'id'> = {
  name: '', adult: true, fruity: 3, sour: 2, bitter: 2, roasty: 2, diet: 'nonveg', spice: 1, allergies: [], no_alcohol: false, taste_set: false,
}
