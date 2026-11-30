// Seeded randomness for Emberfall: one small generator, deterministic per seed,
// so a screenshot scene and a headless play-test always replay the same world.

/** mulberry32: a tiny fast seeded PRNG returning [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn any seed value into a uint32 the generator can use. */
export function hashSeed(seed) {
  const text = String(seed);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A random helper bundle bound to one seed. */
export function makeRng(seed) {
  const next = mulberry32(hashSeed(seed));
  return {
    next,
    /** Integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + next() * (max - min);
    },
    /** Pick one element of an array. */
    pick(array) {
      return array[Math.floor(next() * array.length)];
    },
    /** True with probability p. */
    chance(p) {
      return next() < p;
    },
  };
}
