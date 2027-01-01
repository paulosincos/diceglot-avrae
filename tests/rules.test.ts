/**
 * What the notation page says, line by line, and rules that hold for any formula. The formulas of the second part come from
 * the grammar, so almost all of them have dice and operations.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { createEngine, obsidiandiceroller, random } from 'diceglot';
import { avrae } from '../src/index.ts';
import { code, engine, faces, total } from './helpers.ts';

const page = readFileSync(new URL('../docs/notation.md', import.meta.url), 'utf8');

type Dice = [sides: number, ...values: number[]][];
/** The text of the page, a formula, its dice, and the total that the text says. */
const SAYS: [text: string, formula: string, dice: Dice, total: number][] = [
  ['`7 / 2` is 3', '7 / 2', [], 3],
  ['`7 / 2 * 2` is 7', '7 / 2 * 2', [], 7],
  ['**`//`** divides and rounds down', '1d8 // 3', [[8, 8]], 2],
  ['worth 1 when it is true, and 0 when it is not', '1d20 + 4 >= 13', [[20, 9]], 1],
  ['worth 1 when it is true, and 0 when it is not', '1d20 + 4 >= 13', [[20, 8]], 0],
  ['`(1d20 + 4 >= 13) * 8`', '(1d20 + 4 >= 13) * 8', [[20, 9]], 8],
  ['| `kh2`, `kl2` | keeps the two highest, or the two lowest |', '4d6kh2', [[6, 1, 5, 3, 4]], 9],
  ['| `kh2`, `kl2` | keeps the two highest, or the two lowest |', '4d6kl2', [[6, 1, 5, 3, 4]], 4],
  ['| `pl1`, `ph1` | drops the lowest, or the highest |', '4d6pl1', [[6, 1, 5, 3, 4]], 12],
  ['| `pl1`, `ph1` | drops the lowest, or the highest |', '4d6ph1', [[6, 1, 5, 3, 4]], 8],
  ['| `k>3`, `p2` | keeps the values above 3, drops the ones that are 2 |', '4d6k>3', [[6, 1, 5, 3, 4]], 9],
  ['| `k>3`, `p2` | keeps the values above 3, drops the ones that are 2 |', '4d6p2', [[6, 2, 5, 2, 4]], 9],
  ['| `ro<3` | rolls again, once, the dice below 3 |', '3d6ro<3', [[6, 2, 3, 1, 1, 6]], 10],
  ['| `rr1` | rolls the ones again until no die shows a 1 |', '2d6rr1', [[6, 1, 4, 1, 1, 5]], 9],
  ['| `ra8` | rolls one more die when some die shows an 8, and adds it |', '2d8ra8', [[8, 8, 8, 8]], 24],
  ['| `e8` | rolls one more die for each 8, and for each 8 of the new ones |', '2d8e8', [[8, 8, 8, 8, 2, 3]], 29],
  ['| `mi3`, `ma5` | a lower value becomes 3, a higher one becomes 5 |', '3d6mi3', [[6, 1, 3, 6]], 12],
  ['| `mi3`, `ma5` | a lower value becomes 3, a higher one becomes 5 |', '3d6ma5', [[6, 1, 3, 6]], 9],
  ['| `5` | the values that are 5 |', '3d6k5', [[6, 5, 4, 5]], 10],
  ['| `>5`, `<5` | the values above 5, or below it |', '3d6k>5', [[6, 5, 6, 4]], 6],
  ['| `>5`, `<5` | the values above 5, or below it |', '3d6k<5', [[6, 5, 6, 4]], 4],
  ['after the operations before it', '4d6ph1kh1', [[6, 1, 6, 5, 4]], 5],
  ['`6d6k5k6` keeps the fives and the sixes', '6d6k5k6', [[6, 1, 5, 6, 2, 5, 6]], 22],
  ['With no operation, it is the sum', '(2d8, 1d12 + 1)', [[8, 3, 4], [12, 5]], 13],
  ['`(4d8,)` has one piece, the total of the four dice', '(4d8,)kh1', [[8, 1, 2, 3, 4]], 10],
  ['so `(4d8)kh1` keeps one die', '(4d8)kh1', [[8, 1, 2, 3, 4]], 4],
  ['`(3d8)mi2` is `3d8mi2`', '(3d8)mi2', [[8, 1, 2, 3]], 7],
  ['so in `1d20 adv` the `adv` is a comment', '1d20 adv', [[20, 7]], 7],
  ['`-7 // 2` is -4 and `-7 % 4` is 1', '-7 // 2', [], -4],
  ['`-7 // 2` is -4 and `-7 % 4` is 1', '-7 % 4', [], 1],
  ['From left to right, so it is `1 > 1`', '3 > 2 > 1', [], 0],
  ['| The die that an `e` brings | It can bring another one |', '1d6e6', [[6, 6, 6, 1]], 13],
  ['It brings one more die. Each die does it once', '2d6eh1', [[6, 2, 5, 6, 3]], 16],
];

test('each value that the page says is the one of the notation', () => {
  for (const [text, formula, dice, expected] of SAYS) {
    assert.ok(page.includes(text), `the page does not say: ${text}`);
    assert.equal(total(formula, dice), expected, `${formula}: ${text}`);
  }
});

test('the error of a formula of another notation says which one reads it', () => {
  const got = createEngine({ notation: [avrae, obsidiandiceroller] }).tryRoll('1d66%');
  assert.equal(!got.ok && got.otherNotation, 'obsidiandiceroller');
});

test('the dice on the two sides of an operator give the highlight', () => {
  const highlight = (formula: string, ...dice: Dice): string | null => engine.roll(formula, { random: faces(...dice) }).highlight;
  assert.equal(highlight('1d4 <= 1d20', [4, 2], [20, 20]), 'max');
  assert.equal(highlight('1d20 <= 1d4', [20, 20], [4, 2]), 'max');
  assert.equal(highlight('1d4 <= 1d20', [4, 2], [20, 9]), null);
});

const draw = random.seeded('avrae', 'mulberry32');
const int = (from: number, to: number): number => from + Math.floor(draw.next() * (to - from + 1));
const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)];

function dice(): string {
  const sides = pick([4, 6, 8, 20]);
  let text = `${int(1, 5)}d${sides}`;
  const selector = (): string => pick([`h${int(1, 3)}`, `l${int(1, 3)}`, `>${int(1, sides - 1)}`, `<${int(2, sides)}`, String(int(1, sides))]);
  for (let left = pick([0, 1, 1, 2, 3]); left > 0; left--) text += pick([() => 'k' + selector(), () => 'p' + selector(), () => 'ro' + selector(), () => `rr<${int(1, sides - 1)}`, () => 'ra' + selector(), () => `e${sides}`, () => `mi${int(1, sides)}`, () => `ma${int(1, sides)}`])();
  return text;
}
const value = (depth: number): string =>
  pick([dice, dice, dice, () => String(int(0, 12)), () => (depth > 2 ? '2.5' : `(${sum(depth + 1)})`), () => (depth > 2 ? 'd20' : `(${sum(depth + 1)}, ${sum(depth + 1)})${pick(['', 'kh1', 'pl1', 'k>3'])}`), () => `-${int(1, 9)}`, () => `${dice()} [cold]`])();
function sum(depth = 0): string {
  let text = value(depth);
  for (let left = pick([0, 1, 1, 2]); left > 0; left--) text += pick([' + ', ' - ', ' * ', ' // ', '+', '-']) + value(depth);
  // A zero on the right of a division is an error of the roll.
  return text.replace(/ \/\/ (?=.)/g, ' * ');
}
const formula = (): string => sum() + pick(['', '', '', ' >= 10', ' / 3', ' // 2', ' % 4', ' stealth']);

test('the rules that hold for any formula', async () => {
  const seen = new Set<string>();
  let wrong = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const text = formula();
    seen.add(text);
    const options = { random: random.seeded(seed, 'mulberry32') };
    assert.equal(code(text, options), null, text);
    const first = engine.roll(text, { random: random.seeded(seed, 'mulberry32') });
    const same = (other: typeof first, what: string): void => assert.deepEqual([other.total, other.breakdown, other.highlight], [first.total, first.breakdown, first.highlight], `${what}: ${text} (${seed})`);
    same(engine.roll(text, { random: random.sequence(first.draws) }), 'the same numbers give the same roll');
    if (seed % 10 === 0) same(await engine.rollAsync(text, { random: random.seeded(seed, 'mulberry32') }), 'rollAsync gives what roll gives');
    assert.equal(engine.roll(engine.edit(first), { random: random.sequence([]) }).total, first.total, `an edit that changes nothing keeps the dice: ${text} (${seed})`);
    assert.ok(Number.isInteger(first.total), `a total has no fraction: ${text}`);
    // One character less: the error, when there is one, points inside the text.
    const at = int(0, text.length - 1);
    const cut = text.slice(0, at) + text.slice(at + 1);
    const got = engine.tryRoll(cut, options);
    if (got.ok) continue;
    wrong++;
    const { pos } = got.error.vars as { pos?: number };
    assert.ok(pos === undefined || (pos >= 1 && pos <= cut.length + 1), `${cut}: the place is ${pos}`);
  }
  assert.ok(seen.size > 2500 && wrong > 300, `${seen.size} different formulas, and ${wrong} errors`);
});

test('the dice that one operation keeps are the ones that the other drops', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const [count, keep] = [int(2, 8), int(0, 3)];
    const roll = (operation: string): number => engine.roll(`${count}d6${operation}`, { random: random.seeded(seed, 'mulberry32') }).total ?? NaN;
    for (const selector of [`h${keep}`, `l${keep}`, '>3', '<3', '4']) assert.equal(roll('k' + selector) + roll('p' + selector), roll(''), `${count}d6, ${selector}`);
  }
});
