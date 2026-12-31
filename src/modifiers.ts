/**
 * The operations that no step of the engine does. They are written with the contract that any program has for its own
 * modifiers.
 */
import type { DiceModifier, ModifierDice, StepInput } from 'diceglot';
import { select } from './selectors.ts';
import type { Selector } from './selectors.ts';

function custom(name: string, groups: boolean, average: boolean, apply: (dice: ModifierDice) => void): StepInput {
  const modifier: DiceModifier = { takes: 'nothing', required: false, groups, average, apply };
  return { type: 'custom', name, modifier };
}

/** `k>4` and `p1`: keeps, or drops, by the value. */
export function keepOrDrop(op: 'k' | 'p', selectors: readonly Selector[]): StepInput {
  return custom(op, true, true, (dice) => {
    const { kept } = dice;
    const taken = new Set(select(kept, selectors));
    for (const piece of kept) if (taken.has(piece) === (op === 'p')) dice.discard(piece);
  });
}

/** `rol1`: rolls the highest or the lowest dice again, once. */
export function rerollExtremes(selectors: readonly Selector[]): StepInput {
  return custom('ro', false, false, (dice) => {
    for (const piece of select(dice.kept, selectors)) dice.reroll(piece);
  });
}
