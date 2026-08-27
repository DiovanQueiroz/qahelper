import { DICE_COUNT } from './rules.js';
import type { DieValue } from './types.js';

export type Rng = () => number;

/**
 * PRNG mulberry32: deterministico a partir de uma semente.
 * Usado nos testes e no bot; o servidor usa `secureRng`.
 */
export function seededRng(seed: number): Rng {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const defaultRng: Rng = Math.random;

export function rollDie(rng: Rng = defaultRng): DieValue {
  return ((Math.floor(rng() * 6) % 6) + 1) as DieValue;
}

/** Lanca todos os dados. */
export function rollAll(rng: Rng = defaultRng, count = DICE_COUNT): DieValue[] {
  return Array.from({ length: count }, () => rollDie(rng));
}

/** Relanca somente os dados nao travados. */
export function reroll(dice: readonly DieValue[], held: readonly boolean[], rng: Rng = defaultRng): DieValue[] {
  return dice.map((die, i) => (held[i] ? die : rollDie(rng)));
}
