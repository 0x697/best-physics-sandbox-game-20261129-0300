// What each material is made of: how much strain a joint takes before it snaps, how heavy
// its parts are, and the colours the renderer paints it with. Strain here is the pre-solve
// stretch of a constraint in one step: a beam carrying a tower stretches a little every step,
// and when that stretch passes the material's limit the joint breaks.
export const MATERIALS = {
  wood: { breakStrain: 0.045, mass: 1.0, snap: 'wood beam' },
  steel: { breakStrain: 0.12, mass: 2.2, snap: 'steel beam' },
  rope: { breakStrain: 0.16, mass: 0.3, snap: 'rope' },
  spring: { breakStrain: 0.55, mass: 0.6, snap: 'spring' },
  rim: { breakStrain: 0.5, mass: 1.0, snap: 'wheel rim' },
  spoke: { breakStrain: 0.5, mass: 0.5, snap: 'wheel spoke' },
  crate: { breakStrain: 0.09, mass: 1.0, snap: 'crate edge' },
  balloon: { breakStrain: 0.2, mass: 0.2, snap: 'balloon string' },
};
