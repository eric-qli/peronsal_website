import type { RandomFn } from "./generators/types";

/**
 * Deterministic mulberry32 PRNG. Used in place of Math.random() throughout
 * the particle generators so the generated geometry and color speckle look
 * the same on every page load instead of reshuffling on every refresh.
 */
export function createSeededRandom(seed: number): RandomFn {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
