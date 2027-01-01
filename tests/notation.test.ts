// The expected totals are worked out by hand, from what the public documentation of d20 says.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createEngine, random, rpgdiceroller } from 'diceglot';
import { avrae } from '../src/index.ts';
import { code, engine, faces, total } from './helpers.ts';

type Case = [formula: string, dice: [number, ...number[]][], total: number];
const all = (cases: Case[]) => {
  for (const [formula, dice, expected] of cases) assert.equal(total(formula, dice), expected, formula);
};

test('calculations, with the usual precedence', () => {
  all([
    ['2d8 + 1d6 + 3', [[8, 2, 7], [6, 4]], 16],
    ['2 + 3 * 4', [], 14],
    ['(2 + 3) * 4', [], 20],
    ['10 - 3 - 2', [], 5],
    ['-1d6 + 10', [[6, 4]], 6],
    ['2 * -3', [], -6],
    ['--2', [], 2],
    ['+4', [], 4],
    ['d12', [[12, 9]], 9],
    ['d%', [[100, 42]], 42],
    ['2d%', [[100, 42, 8]], 50],
    ['0d6 + 2', [], 2],
  ]);
});

test('divisions, and a total with no fraction', () => {
  all([
    ['1d6 // 2', [[6, 5]], 2],
    ['-7 // 2', [], -4],
    ['7 // 2 * 2', [], 6],
    ['1d6 / 2', [[6, 5]], 2],
    ['-7 / 2', [], -3],
    ['-1 / 2', [], 0],
    // Only the whole total is rounded, and not each part.
    ['7 / 2 * 2', [], 7],
    ['1.5 * 3', [], 4],
    ['1.5 * 4', [], 6],
    ['7 % 4', [], 3],
    ['-7 % 4', [], 1],
  ]);
  assert.ok(Object.is(total('-1 / 2'), 0));
  for (const formula of ['1 / 0', '1 // 0', '1 % 0']) assert.equal(code(formula), 'divZero', formula);
});

test('comparisons give 1 or 0, after the calculations', () => {
  all([
    ['1d20 + 4 >= 14', [[20, 10]], 1],
    ['1d20 + 4 >= 14', [[20, 9]], 0],
    ['1d6 > 3', [[6, 3]], 0],
    ['1d6 < 3', [[6, 2]], 1],
    ['1d6 <= 3', [[6, 3]], 1],
    ['1d6 == 1d6', [[6, 3, 3]], 1],
    ['1d6 != 1d6', [[6, 3, 3]], 0],
    ['(1d20 >= 11) * 5', [[20, 15]], 5],
    ['3 > 2 > 1', [], 0],
    ['7 / 2 > 3', [], 1],
  ]);
});

test('keep and drop, with every selector', () => {
  all([
    ['4d8kh3', [[8, 2, 5, 1, 4]], 11],
    ['2d20kh1 + 3', [[20, 4, 17]], 20],
    ['2d20kl1', [[20, 4, 17]], 4],
    ['4d6pl1', [[6, 2, 5, 1, 4]], 11],
    ['4d6ph2', [[6, 2, 5, 1, 4]], 3],
    ['4d6k>3', [[6, 2, 5, 1, 4]], 9],
    ['4d6k<3', [[6, 2, 5, 1, 4]], 3],
    ['4d6p1', [[6, 1, 5, 1, 4]], 9],
    ['4d6k5', [[6, 1, 5, 5, 4]], 10],
    ['4d6k6', [[6, 1, 5, 5, 4]], 0],
    ['2d6kh5', [[6, 1, 5]], 6],
    ['2d6kh0', [[6, 1, 5]], 0],
    // A selector looks at the dice that are still kept.
    ['4d6p6kh1', [[6, 6, 5, 1, 4]], 5],
  ]);
});

test('the same operator again is one more selector', () => {
  all([
    ['5d6k1k6', [[6, 1, 6, 3, 1, 4]], 8],
    ['4d6kh1kl1', [[6, 2, 5, 1, 4]], 6],
    ['4d6ph1pl1', [[6, 2, 5, 1, 4]], 6],
    ['3d6e5e6', [[6, 5, 6, 1], [6, 2, 3]], 17],
    ['3d6ro1ro2', [[6, 1, 2, 5], [6, 2, 4]], 11],
    // At most one die, also with two selectors.
    ['3d6ra5ra6', [[6, 5, 6, 1], [6, 2]], 14],
  ]);
});

test('rerolls', () => {
  all([
    ['3d6ro1', [[6, 1, 4, 1], [6, 1, 5]], 10],
    ['2d8ro<3', [[8, 2, 5], [8, 1]], 6],
    ['2d6ro>4', [[6, 2, 5], [6, 6]], 8],
    ['3d6rol1', [[6, 1, 2, 3], [6, 6]], 11],
    ['3d6roh2', [[6, 1, 2, 3], [6, 6, 4]], 11],
    ['1d6rr<3', [[6, 2, 1, 2, 5]], 5],
    ['2d6rr1', [[6, 1, 4], [6, 1], [6, 3]], 7],
    ['1d20ro1 + 7', [[20, 1, 12]], 19],
  ]);
});

test('explosions, and one more die', () => {
  all([
    ['2d6e6', [[6, 6, 3], [6, 6], [6, 2]], 17],
    ['2d6e>4', [[6, 5, 1], [6, 2]], 8],
    ['3d6e6kh2', [[6, 6, 3, 2], [6, 5]], 11],
    // Only the dice that are the highest at each moment, and each one once.
    ['2d6eh1', [[6, 3, 5], [6, 2]], 10],
    ['2d6eh1', [[6, 3, 5], [6, 6], [6, 1]], 15],
    ['2d6eh1', [[6, 3, 5], [6, 5]], 13],
    ['3d6eh2', [[6, 3, 5, 1], [6, 4, 2], [6, 1]], 16],
    ['2d6eh1e1', [[6, 1, 5], [6, 1, 2], [6, 3]], 12],
    ['2d1eh2', [[1, 1, 1], [1, 1, 1]], 4],
    ['2d6el1', [[6, 3, 5], [6, 4]], 12],
    ['2d6ra6', [[6, 6, 6], [6, 6]], 18],
    ['2d6ra6', [[6, 6, 6], [6, 1]], 13],
    ['2d6ra6', [[6, 1, 5]], 6],
    ['2d6ra>4', [[6, 5, 1], [6, 6]], 12],
  ]);
});

test('a die that was dropped does not explode, and is not rolled again', () => {
  // Every die given has to be used, so a draw for a dropped die fails here.
  assert.equal(total('4d6kh1e1', [[6, 1, 2, 3, 4]]), 4);
  assert.equal(total('4d6kl1e1', [[6, 1, 2, 3, 4, 5]]), 6);
  assert.equal(total('4d6p1e1', [[6, 1, 2, 3, 4]]), 9);
  assert.equal(total('4d6kh1ro1', [[6, 1, 2, 3, 4]]), 4);
  assert.equal(total('4d6kh3rr<4', [[6, 1, 2, 3, 5, 3, 6, 4]]), 15);
  assert.equal(total('4d6e1kh1', [[6, 1, 2, 3, 4, 5]]), 5);
});

test('operations after the ones that a function does', () => {
  all([
    ['2d6ra6kh1', [[6, 6, 2], [6, 5]], 6],
    ['2d6ra6kl2', [[6, 6, 2], [6, 5]], 7],
    ['2d6ra6pl1', [[6, 6, 2], [6, 5]], 11],
    ['2d6ra6k>4', [[6, 6, 2], [6, 5]], 11],
    ['2d6ra6mi3', [[6, 6, 1], [6, 2]], 12],
    ['2d6ra6ma4', [[6, 6, 1], [6, 2]], 7],
    ['2d6ra6ro1', [[6, 6, 1], [6, 2], [6, 5]], 13],
    ['2d6ra6rr<3', [[6, 6, 1], [6, 2], [6, 1, 4], [6, 3]], 13],
    ['2d6ra6e6', [[6, 6, 1], [6, 2], [6, 3]], 12],
    // The ones before it are done first.
    ['3d6pl1ra6', [[6, 6, 1, 2], [6, 4]], 12],
    ['2d6mi3ra3', [[6, 6, 1], [6, 2]], 11],
  ]);
});

test('minimum and maximum of each die', () => {
  all([
    ['3d6mi3', [[6, 1, 3, 5]], 11],
    ['3d6ma4', [[6, 1, 5, 6]], 9],
    ['3d6mi2ma4', [[6, 1, 3, 6]], 9],
    ['3d6mi2mi3', [[6, 1, 2, 6]], 12],
    ['3d6mi3kl1', [[6, 1, 4, 6]], 3],
    ['1d20mi10 + 5', [[20, 4]], 15],
  ]);
});

test('sets compare the total of each expression', () => {
  all([
    ['(2d6, 1d8)', [[6, 2, 3], [8, 7]], 12],
    ['(2d6, 1d8)kh1', [[6, 2, 3], [8, 7]], 7],
    ['(2d6, 1d8, 3)pl1', [[6, 2, 3], [8, 7]], 12],
    ['(2d6, 1d8, 3)k<6', [[6, 2, 3], [8, 7]], 8],
    ['(2d6, 1d8, 5)p5', [[6, 2, 3], [8, 7]], 7],
    ['(1d6 + 1, 4d8kh3)kh1 * 2', [[6, 6], [8, 1, 2, 3, 4]], 18],
    ['(1, 2, 3,)', [], 6],
    ['()', [], 0],
    ['() + 2', [], 2],
    ['( )', [], 0],
    ['((1, 2), 3)kl1', [], 3],
    ['(-3, 2)pl1', [], 2],
  ]);
});

test('the operations of a set act from left to right, as the ones of dice do', () => {
  const dice: [number, ...number[]][] = [[6, 1, 2, 6]];
  assert.equal(total('(1d6, 1d6, 1d6)ph1kh1', dice), 2);
  assert.equal(total('3d6ph1kh1', dice), 2);
  assert.equal(total('(1d6, 1d6, 1d6)p6kh1', dice), 2);
  assert.equal(total('(1d6, 1d6, 1d6)k<6ph1', dice), 1);
  assert.equal(total('(1d6, 1d6, 1d6)kh2pl1', dice), 6);
  assert.equal(total('(1d6, 1d6, 1d6)kh1ph1', dice), 0);
  assert.equal(engine.rollTotal('(1d6, 1d8, 1d10)ph1kh1', { average: true }), 4.5);
});

test('a set of one is one piece, and parentheses alone are not a set', () => {
  all([
    ['(3d8,)', [[8, 1, 2, 3]], 6],
    ['(3d8,)kh1', [[8, 1, 2, 3]], 6],
    ['(3d8,)pl1', [[8, 1, 2, 3]], 0],
    ['(3d8,)p6', [[8, 1, 2, 3]], 0],
    ['(3d8,)p5', [[8, 1, 2, 3]], 6],
    ['(5,)p5', [], 0],
    ['(3d6)kh1', [[6, 1, 2, 3]], 3],
    ['((3d6))kh1', [[6, 1, 2, 3]], 3],
    ['((1, 2, 3))kh2', [], 5],
    ['((1, 2, 3)kh2)kl1', [], 2],
    ['(3d6 + 1,)kh1', [[6, 1, 2, 3]], 7],
    ['(3d6 + 1,)p7', [[6, 1, 2, 3]], 0],
    ['(1d6 // 2,)p2', [[6, 5]], 0],
    ['((3d8,))kh1', [[8, 1, 2, 3]], 6],
  ]);
});

test('operations after the parentheses of dice are for the dice', () => {
  all([
    ['(3d6)mi3', [[6, 1, 2, 5]], 11],
    ['(3d6kh2)kl1', [[6, 1, 2, 5]], 2],
    ['((3d6)mi3)kh1', [[6, 1, 2, 5]], 5],
    ['((3d6)mi3)ma4', [[6, 1, 2, 5]], 10],
    ['(3d6)ro1 + 1', [[6, 1, 2, 5], [6, 4]], 12],
    ['(2d6)ra6', [[6, 6, 2], [6, 5]], 13],
    ['(2d6)mi3ra6kl1', [[6, 6, 2], [6, 5]], 3],
    ['(2d6ra6)kh1', [[6, 6, 2], [6, 5]], 6],
    ['((2d6ra6)pl1)ma4', [[6, 6, 2], [6, 5]], 8],
    ['((2d6)eh1)kl1', [[6, 3, 5], [6, 2]], 2],
    // Two operations, and not one with two selectors, because the parentheses are between them.
    ['(4d6k5)k6', [[6, 5, 5, 6, 1]], 0],
    ['(4d6ra1k5)k6', [[6, 5, 5, 6, 2]], 0],
    ['(3d6 [cold])kh1', [[6, 1, 2, 5]], 5],
  ]);
  const text = (formula: string, ...dice: [number, ...number[]][]) => engine.roll(formula, { random: faces(...dice) }).text;
  assert.equal(text('(3d6)mi3 + 1', [6, 1, 2, 5]), '(3d6)mi3 + 1 = ([3^, 3^, 5]) + 1 = 12');
  assert.equal(text('(2d6)ra6', [6, 6, 2], [6, 5]), '(2d6)ra6 = ([6, 2])ra6[5] = 13');
});

test('annotations and the comment stay in the text', () => {
  const outcome = engine.roll('2d6[slashing] + 1d4 [cold damage] with the axe', { random: faces([6, 3, 4], [4, 2]) });
  assert.equal(outcome.total, 9);
  assert.equal(outcome.comment, 'with the axe');
  assert.match(outcome.text, /\[slashing\].*\[cold damage\]/);
  all([
    ['(1d6 + 1) [fire] * 2', [[6, 3]], 8],
    ['-(1d6 + 1) [a] [b]', [[6, 3]], -4],
    ['(1d6 [fire], 2 [cold])kh1', [[6, 3]], 3],
  ]);
  assert.equal(engine.roll('1d20 \\d20 is my die', { random: faces([20, 3]) }).comment, 'd20 is my die');
});

test('the breakdown shows the formula as it was written', () => {
  const text = (formula: string, ...dice: [number, ...number[]][]) => engine.roll(formula, { random: faces(...dice) }).text;
  assert.equal(text('1d20 + 4 >= 14', [20, 10]), '1d20 + 4 >= 14 = [10] + 4 >= 14 = 1');
  assert.equal(text('4d6p1', [6, 1, 3, 5, 1]), '4d6p1 = [1d, 3, 5, 1d] = 8');
  assert.equal(text('(3d8,)kh1', [8, 1, 2, 3]), '(3d8,)kh1 = ([1, 2, 3],) = 6');
  // The dice that a function throws come after its text.
  assert.equal(text('2d6ra6kh1', [6, 6, 2], [6, 5]), '2d6ra6kh1 = [6, 2d]ra6kh1[5d] = 6');
  assert.equal(text('1d6 / 2', [6, 5]), '1d6 / 2 = [5] / 2 = 2');
});

test('a natural 20 and a natural 1 are seen through the calculations', () => {
  const highlight = (formula: string, face: number) => engine.roll(formula, { random: faces([20, face]) }).highlight;
  for (const formula of ['1d20 + 4', '1d20 / 2', '1d20 + 4 >= 14', '1d20 // 2']) {
    assert.equal(highlight(formula, 20), 'max', formula);
    assert.equal(highlight(formula, 1), 'min', formula);
    assert.equal(highlight(formula, 12), null, formula);
  }
});

test('an average works for sums, and is refused for comparisons', () => {
  const average = (formula: string) => engine.rollTotal(formula, { average: true });
  assert.equal(average('2d6 + 1'), 8);
  // The fraction of an average stays.
  assert.equal(average('1d6 / 2'), 1.75);
  // What rolls more dice is left out, as in the engine.
  for (const formula of ['2d6e6', '2d6ro1', '2d6ra6', '2d6eh1', '2d6rol1']) assert.equal(average(formula), 7, formula);
  assert.equal(average('2d6ra6mi4'), 8);
  // Each die is worth 3.5.
  assert.equal(average('2d6k>3'), 7);
  assert.equal(average('2d6k5'), 0);
  assert.equal(code('1d20 >= 10', { average: true }), 'noAverage');
});

test('the program can add modifiers', () => {
  const double = { takes: 'nothing', required: false, groups: false, average: false, apply: (dice: { score(points: (value: number) => number): void }) => dice.score((value) => value * 2) } as const;
  const modifiers = { add: { double } };
  assert.equal(total('2d6double', [[6, 1, 5]], { modifiers }), 12);
  assert.equal(total('3d6kh2double', [[6, 1, 5, 2]], { modifiers }), 14);
  assert.equal(total('(3d6)kh2double', [[6, 1, 5, 2]], { modifiers }), 14);
  assert.equal(total('(3d6)double', [[6, 1, 5, 2]], { modifiers }), 16);
  assert.equal(code('(1d6, 2)double', { modifiers }), 'modifierGroup');
  assert.equal(code('(1d6 + 2)double', { modifiers }), 'afterCalculation');
  assert.equal(code('2d6double'), 'unknownModifier');

  const seen: unknown[] = [];
  const top = { takes: 'number', required: false, groups: false, average: false, apply: (_: unknown, { number }: { number: number | null }) => void seen.push(number) } as const;
  const hit = { takes: 'target', required: false, groups: false, average: false, apply: (_: unknown, { test }: { test: ((value: number) => boolean) | null }) => void seen.push(test?.(4) ?? null) } as const;
  const given = { modifiers: { add: { top, hit } } };
  for (const formula of ['1d6top3', '1d6top', '1d6hit>3', '1d6hit4', '1d6hit<=3', '1d6hit']) assert.equal(code(formula, given), null, formula);
  assert.deepEqual(seen, [3, null, true, true, false, null]);
  assert.equal(code('1d6hit>', given), 'endsEarly');
});

test('a wrong formula says what is wrong', () => {
  const wrong: Record<string, string> = {
    '': 'empty',
    '   ': 'empty',
    '1d6 +': 'endsEarly',
    '1d6 >=': 'endsEarly',
    '1d': 'missingFaces',
    '1d0': 'noFaces',
    '1dx': 'unexpected',
    '1.5d6': 'wholeDice',
    '(1d6': 'missingClose',
    '(1d6,': 'missingClose',
    '1d6)': 'unmatchedClose',
    ')': 'unmatchedClose',
    '(1 2)': 'unexpected',
    '(,)': 'unexpected',
    '1d6[fire': 'missingBracket',
    '1d6zz': 'unknownModifier',
    '1d6KH1': 'unknownModifier',
    '1d6kh': 'conditionNumber',
    '1d6k': 'conditionNumber',
    '1d6ro<': 'conditionNumber',
    '(1d6, 2)e6': 'modifierGroup',
    '(3d8,)mi2': 'modifierGroup',
    '((1, 2))ro1': 'modifierGroup',
    '3kh1': 'unexpected',
    '2(3)': 'unexpected',
    strength: 'unexpected',
    '1d6kh99999999999999999999': 'tooLarge',
  };
  for (const [formula, expected] of Object.entries(wrong)) assert.equal(code(formula), expected, formula);
});

test('a part that a space took away is not a comment (Safeguard SA2)', () => {
  for (const formula of ['4d8 kh3', '1d20 ro1', '1d20 2d6', '1d20 d6', '1d20 + 2 mi10', '1d20 e>5 now']) assert.equal(code(formula), 'textLooksLikeDice', formula);
  for (const formula of ['1d20 keep going', '1d20 dagger', '1d20 3 goblins', '1d20 \\kh3', '1d20 élan']) assert.equal(code(formula), null, formula);
  // A comparison with one `=` would be a comment, and the total would be the one of the dice.
  for (const formula of ['4d6 = 14', '4d6 =14', '4d6 = 2d6', '4d6 = d%', '4d6 = (3 + 4)', '4d6 = -1', '4d6 = .5', '4d6=14']) assert.equal(code(formula), 'useInstead', formula);
  assert.equal(code('4d6 => 14'), 'unexpected');
  for (const formula of ['4d6 \\= 14', '4d6 = damage', '4d6 =)', '4d6 == 14']) assert.equal(code(formula), null, formula);
});

test('what has no clear meaning is refused (Safeguard SA3)', () => {
  const text = (formula: string) => {
    const result = engine.tryRoll(formula);
    return result.ok ? '' : result.error.text;
  };
  for (const formula of ['2d6mih1', '2d6ma<3', '2d6mi2mi>3', '2d6ra6mil1']) assert.equal(code(formula), 'onlyNumber', formula);
  for (const formula of ['2d6rrh1', '2d6rr1rrl2', '2d6ra6rrl1']) assert.equal(code(formula), 'neverEnds', formula);
  for (const formula of ['(1d6 + 2)kh1', '(5)k5', '(1d6 // 2)p2', '(-1d6)mi2', '((1d6 + 2))pl1']) assert.equal(code(formula), 'afterCalculation', formula);
  assert.equal(text('2d6mih1'), '"mih1" at position 4: "mi" takes only a number, such as mi2.');
  assert.equal(text('2d6rrh1'), '"rrh1" at position 4 would never end: there is always a highest and a lowest die. Use "ro" to roll it again once.');
  assert.equal(text('(1d6 + 2)kh1'), '"kh1" at position 10 is after a calculation. It works on dice and on sets: for a set of one, write a comma before the ")".');
});

test('what never ends stops at the limits of the roll (Safeguard SA1)', () => {
  for (const formula of ['1d1e1', '1d1rr1', '1d1ra1e1', '1d1ra1rr1', '1d6eh99999999', '9000d1mi2ra2rr1', '9000d1mi2ra2e1']) assert.equal(code(formula), 'tooManyDice', formula);
});

test('a long text and a deep one are refused (Safeguards S5, S6 and S21)', () => {
  assert.equal(code('1'.repeat(1_000_000)), 'tooLong');
  for (const [open, close] of [['(', ')'], ['-', ''], ['(1,', ')']]) assert.equal(code(open.repeat(110) + '1' + close.repeat(110)), 'tooDeep', open);
  assert.equal(code('1' + '//1'.repeat(200)), 'tooDeep');
});

test('a roll can be edited, and the dice that fell stay', () => {
  const cases: [string, [number, ...number[]][]][] = [
    ['1d20 + 1d6 // 2 + 3', [[20, 15], [6, 5]]],
    ['2d6ra6 + 1', [[6, 6, 2], [6, 5]]],
    ['(1d20, 10)kh1 + 3', [[20, 15]]],
    ['4d6p1 + 2', [[6, 1, 2, 3, 4]]],
    ['1d20 + 4 >= 14', [[20, 12]]],
    ['1d6 / 2', [[6, 5]]],
  ];
  for (const [formula, dice] of cases) {
    const before = engine.roll(formula, { random: faces(...dice) });
    const again = engine.roll(engine.edit(before), { random: random.sequence([]) });
    assert.equal(again.total, before.total, formula);
  }
});

test('no text throws anything but the error of a formula', () => {
  const next = random.seeded(7);
  const pieces = ['d', '6', '2', '1d8', 'kh', 'kl1', 'p1', 'k>', 'ro<3', 'rr1', 'ra6', 'e6', 'eh1', 'mi2', 'ma', '>=', '==', '!=', '<', '+', '-', '*', '/', '//', '%', '(', ')', ',', '[a]', '[', ' ', '1.5', '\\', '$'];
  let rolled = 0;
  for (let i = 0; i < 60_000; i++) {
    const formula = Array.from({ length: 1 + (i % 9) }, () => pieces[Math.floor(next.next() * pieces.length)]).join('');
    // `tryRoll` gives a failure for a wrong formula, and throws for a mistake of the notation.
    if (engine.tryRoll(formula, { random: next, limits: { dice: 200 } }).ok) rolled++;
  }
  assert.ok(rolled > 1000, `only ${rolled} formulas were rolled`);
});

/** What the error of a formula carries, or null when it rolls. */
const error = (formula: string) => {
  const result = engine.tryRoll(formula);
  return result.ok ? null : result.error.vars;
};

test('a comparison of two equal values', () => {
  assert.deepEqual(['<', '<=', '>', '>=', '==', '!='].map((op) => total(`3 ${op} 3`)), [0, 1, 0, 1, 1, 0]);
});

test('a sum of whole numbers stays a sum, so edit gives its parts; only a fraction is rounded', () => {
  const parts = engine.edit(engine.roll('1d20+5', { random: faces([20, 7]) }));
  assert.deepEqual(parts.map(({ text }) => text), ['1d20', '5']);
  assert.equal(total('7.5'), 7);
  assert.equal(total('-7.5'), -7);
});

test('an error says the condition, and the place, of what is wrong', () => {
  assert.deepEqual(error('2d6k>x'), { condition: 'k>' });
  assert.deepEqual(error('2d6zz'), { name: 'zz', pos: 4 });
  assert.deepEqual(error('4d8 kh3'), { text: 'kh3', pos: 5 });
});

test('spaces may come before the closing parenthesis', () => {
  assert.equal(total('( 1d20 )', [[20, 9]]), 9);
});

test('the largest number and the deepest formula are read, and one more is not', () => {
  assert.deepEqual([code('2d6k1000000000'), code('2d6k1000000001')], [null, 'tooLarge']);
  assert.deepEqual([code('(1)', { limits: { depth: 2 } }), code('(1)', { limits: { depth: 1 } })], [null, 'tooDeep']);
});

test('a piece of a roll with capital letters, or with a d apart from its number, is not a comment (Safeguard SA2)', () => {
  for (const formula of ['4d6 KH3', '4d6 K3', '4d6 Kh3', '1 d 20', '1d20 D20', '1d20 2 D 6', '1d20 d %', '2d6 [cold] 2d6', '2d6 [cold] RO1']) assert.equal(code(formula), 'textLooksLikeDice', formula);
  for (const formula of ['1d20 \\KH3', '1d20 D&D', '1d20 Perception', '1d20 King 3', '1d20 2nd try', '1d20 with 2 daggers']) assert.equal(code(formula), null, formula);
});

const triple = { takes: 'nothing', required: false, groups: false, average: false, apply: (dice: { score(points: (value: number) => number): void }) => dice.score((value) => value * 3) } as const;

test('a modifier of the program cannot have a name that the notation reads first', () => {
  for (const op of ['k', 'p', 'rr', 'ro', 'ra', 'e', 'mi', 'ma']) {
    for (const name of [op, `${op}h`, `${op}l`]) assert.throws(() => engine.with({ modifiers: { add: { [name]: triple } } }), /cannot be a modifier name/, name);
  }
});

test('a modifier of the program comes after the operations, and not after ra or an e of the highest', () => {
  const own = { modifiers: { add: { trp: triple } } };
  assert.equal(code('2d6kh1trp', own), null);
  assert.equal(code('2d6e6trp', own), null);
  for (const formula of ['2d6ra6trp', '2d6eh1trp', '(2d6ra6)trp']) assert.equal(code(formula, own), 'repeatedModifier', formula);
  const wrong = engine.tryRoll('2d6ra6trp', own);
  assert.deepEqual(!wrong.ok && wrong.error.vars, { name: 'trp', pos: 7 });
});

test('a comparison is one part in edit, as the page says', () => {
  const parts = engine.edit(engine.roll('1d20 + 4 >= 14', { random: faces([20, 12]) }));
  assert.equal(parts.length, 1);
});

test('a piece of a roll in the comment gives a note, and the roll goes on', () => {
  const notes = (formula: string) => engine.roll(formula).notes.map(({ code, vars }) => [code, vars]);
  assert.deepEqual(notes('1d8 slashing + 2d6'), [['notRolled', { text: '+ 2d6', pos: 14 }]]);
  for (const formula of ['1d8', '1d8 slashing', '1d8 for 3 goblins', '1d8 \\ slashing + 2d6']) assert.deepEqual(notes(formula), [], formula);
});

test('the error of another notation suggests this one, when it reads the formula', () => {
  const other = createEngine({ notation: [rpgdiceroller, avrae] });
  const suggested = (formula: string) => {
    const result = other.tryRoll(formula);
    return result.ok ? null : result.otherNotation;
  };
  assert.equal(suggested('4d6mi2k3'), 'avrae');
  assert.equal(suggested('4d6??'), undefined);
});

test('a new part beside a comparison is added to it, and does not go in its target', () => {
  const parts = engine.edit(engine.roll('1d20 + 4 >= 14', { random: faces([20, 12]) }));
  const outcome = engine.roll([...parts, { text: '1d4' }], { random: faces([4, 3]) });
  assert.deepEqual([outcome.formula, outcome.total], ['(1d20 + 4 >= 14)+1d4', 4]);
  assert.deepEqual(outcome.dice.map(({ value }) => value), [12, 3]);
  assert.equal(engine.roll(parts, { random: faces() }).formula, '1d20 + 4 >= 14');
});
