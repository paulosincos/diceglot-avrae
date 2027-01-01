/** The dice that the selectors of one operation take, `k5k>7kh2`: which ones, and how much work it is. */
import assert from 'node:assert/strict';
import test from 'node:test';

import { readOperations, select } from '../src/selectors.ts';
import type { Selector } from '../src/selectors.ts';

interface Die {
  readonly id: number;
  readonly value: number;
}

const diceOf = (...values: number[]): Die[] => values.map((value, id) => ({ id, value }));
const selectorsOf = (text: string): readonly Selector[] => readOperations(text, 0)[0].selectors;
const taken = (text: string, ...values: number[]): number[] => select(diceOf(...values), selectorsOf(text)).map(({ id }) => id);

test('a selector takes dice by their value, in the order they were rolled', () => {
  assert.deepEqual(taken('k5', 5, 1, 5), [0, 2]);
  assert.deepEqual(taken('k>3', 3, 4, 6), [1, 2]);
  assert.deepEqual(taken('k<3', 3, 2, 1), [1, 2]);
  assert.deepEqual(taken('kh2', 1, 6, 3, 5), [1, 3]);
  assert.deepEqual(taken('kl2', 4, 1, 6, 3), [1, 3]);
});

test('among equal values, h and l take the dice rolled first', () => {
  assert.deepEqual(taken('kh1', 2, 6, 6), [1]);
  assert.deepEqual(taken('kl1', 6, 2, 2), [1]);
});

test('h and l with 0 take nothing, and with more than there are they take all', () => {
  assert.deepEqual(taken('kh0', 1, 2), []);
  assert.deepEqual(taken('kl9', 1, 2), [0, 1]);
});

test('many selectors take what at least one of them takes, each die once', () => {
  assert.deepEqual(taken('k5k6', 5, 1, 6, 5), [0, 2, 3]);
  assert.deepEqual(taken('kh1kh2', 1, 6, 3, 5), [1, 3]);
  assert.deepEqual(taken('kh2kh1', 1, 6, 3, 5), [1, 3]);
  assert.deepEqual(taken('kl1kl2', 4, 1, 6, 3), [1, 3]);
  assert.deepEqual(taken('k>5k>3', 3, 4, 6), [1, 2]);
  assert.deepEqual(taken('k<2k<4', 3, 4, 1), [0, 2]);
  assert.deepEqual(taken('kh1kl1k3', 3, 1, 6, 4, 3), [0, 1, 2, 4]);
});

test('many selectors go over the dice as few times as one of each kind (Safeguard SA4)', () => {
  let reads = 0;
  const dice = Array.from({ length: 1000 }, (_, id) => ({
    id,
    get value() {
      reads++;
      return (id * 7) % 11;
    },
  }));
  const readsOf = (text: string): number => {
    reads = 0;
    select(dice, selectorsOf(text));
    return reads;
  };
  const few = readsOf('kh500kl500k3k>9k<1');
  const many = readsOf('kh500kl500k3k>9k<1'.repeat(40));
  assert.ok(many <= few, `${many} reads of a value, and ${few} with one selector of each kind`);
});
