/**
 * Deterministic PRNG (mulberry32), seed mixing, string hashing (FNV-1a 32-bit),
 * and random seed generation for shared seeded slopes.
 * Functional specs: engine:simulation-primitives
 */

/** engine:simulation-primitives - mulberry32 deterministic PRNG returning [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** engine:simulation-primitives - mixes two 32-bit integers into an unsigned 32-bit hash. */
export function mix(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** engine:simulation-primitives - FNV-1a 32-bit unsigned string hash. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** engine:simulation-primitives - generates a random unsigned 32-bit seed. */
export function randomSeed(): number {
  return (Math.random() * 4294967296) >>> 0;
}
