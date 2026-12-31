/**
 * What the engine has no node for. A formula cannot call these functions: only the reader writes the calls, for the
 * operators of the notation.
 */
import { message } from 'diceglot';
import type { FunctionArg, FunctionContext, RolledDie, RolledItem, RollFunction } from 'diceglot';
import { isExtreme, readOperations, select } from './selectors.ts';
import type { Operation, Selector } from './selectors.ts';

/** The only result of an argument, as a number. */
function single(arg: FunctionArg, ctx: FunctionContext): { value: number; item: RolledItem } {
  const { items } = arg.roll();
  if (items.length !== 1) ctx.fail(message('listHere'));
  const [item] = items;
  return { value: item.value.kind === 'number' ? item.value.value : ctx.fail(message('notNumber')), item };
}

const number = (value: number, dice: readonly RolledDie[]): RolledItem => ({ value: { kind: 'number', value }, dice });

/** An operator between two values. All the dice of both count in the result. */
const between = (calculate: (left: number, right: number, ctx: FunctionContext) => number): RollFunction => ({
  args: { min: 2, max: 2 },
  evaluate(args, ctx) {
    const [left, right] = args.map((arg) => single(arg, ctx));
    return { items: [number(calculate(left.value, right.value, ctx), [...left.item.dice, ...right.item.dice])] };
  },
});

/** 1 when it is true, and 0 when it is not. An average says nothing about that. */
const comparison = (holds: (left: number, right: number) => boolean): RollFunction =>
  between((left, right, ctx) => (ctx.average ? ctx.fail(message('noAverage')) : Number(holds(left, right))));

/** A die as the operations below see it: they can change its value. */
interface Piece {
  readonly die: RolledDie;
  value: number;
}

/** One operation on the dice, from the ones still kept to the ones kept after it. */
function operate({ op, selectors }: Operation, kept: Piece[], ctx: FunctionContext): Piece[] {
  const roll = (pieces: readonly Piece[]): Piece[] => ctx.throwDice(pieces.map(({ die }) => die.max)).map((die) => ({ die, value: die.value }));
  switch (op) {
    case 'k':
      return select(kept, selectors);
    case 'p': {
      const taken = new Set(select(kept, selectors));
      return kept.filter((piece) => !taken.has(piece));
    }
    case 'mi':
    case 'ma':
      for (const { number } of selectors) for (const piece of kept) piece.value = op === 'mi' ? Math.max(piece.value, number) : Math.min(piece.value, number);
      return kept;
    default:
  }
  // What rolls more dice is skipped in an average, as the engine does.
  if (ctx.average) return kept;
  if (op === 'ra') return [...kept, ...roll(select(kept, selectors).slice(0, 1))];
  // Safeguard SA1 (docs/safeguards.md): `throwDice` stops these at the limit of dice, and each turn looks only at the
  // dice that are new, so the work grows with the dice and not with their square.
  if (op === 'e') {
    const matches = matcher(selectors);
    for (let taken = matches(kept); taken.length > 0; ) {
      const more = roll(taken);
      for (const piece of more) kept.push(piece);
      taken = matches(more);
    }
    return kept;
  }
  // `ro` and `rr`: the new die takes the place of the old one. The reader refuses an `rr` with `h` or `l`.
  const places = new Map(kept.map((piece, index) => [piece, index]));
  for (let taken = select(kept, selectors); taken.length > 0; ) {
    const more = roll(taken);
    more.forEach((piece, index) => {
      const place = places.get(taken[index]) ?? 0;
      kept[place] = piece;
      places.set(piece, place);
    });
    if (op === 'ro') break;
    taken = select(more, selectors);
  }
  return kept;
}

/**
 * Takes the dice in groups, as they are rolled, and says which ones of each group a selector takes among all of them. A
 * die that was left out never comes back: more dice only make it harder to be the highest, or the lowest.
 */
function matcher(selectors: readonly Selector[]): (group: readonly Piece[]) => Piece[] {
  const tests = selectors.map((selector) => {
    if (!isExtreme(selector)) return (group: readonly Piece[]) => select(group, [selector]);
    let best: Piece[] = [];
    return (group: readonly Piece[]) => {
      // With room for everyone there is nothing to compare.
      if (best.length + group.length <= selector.number) {
        for (const piece of group) best.push(piece);
        return group;
      }
      best = select([...best, ...group], [selector]);
      const chosen = new Set(best);
      return group.filter((piece) => chosen.has(piece));
    };
  });
  return (group) => {
    const taken = new Set(tests.flatMap((test) => test(group)));
    return group.filter((piece) => taken.has(piece));
  };
}

/** The dice of the first argument, and the operations that are the text of each one of the others. */
const operations: RollFunction = {
  args: { min: 2, max: null },
  evaluate([dice, ...written], ctx) {
    const { item } = single(dice, ctx);
    let kept: Piece[] = item.dice.filter((die) => die.kept).map((die) => ({ die, value: die.value }));
    for (const { text } of written) for (const operation of readOperations(text, 0)) kept = operate(operation, kept, ctx);
    return { items: [number(kept.reduce((sum, { value }) => sum + value, 0), kept.map(({ die }) => die))] };
  },
};

/** The result with no fraction, rounded toward zero. An average keeps its fraction. */
const whole: RollFunction = {
  args: { min: 1, max: 1 },
  evaluate([arg], ctx) {
    const { value, item } = single(arg, ctx);
    // `+ 0` turns -0 into 0.
    return { items: [{ ...item, value: { kind: 'number', value: ctx.average ? value : Math.trunc(value) + 0 } }] };
  },
};

export const FUNCTIONS = {
  operations,
  whole,
  intdiv: /* @__PURE__ */ between((left, right, ctx) => (right === 0 ? ctx.fail(message('divZero')) : Math.floor(left / right))),
  eq: /* @__PURE__ */ comparison((left, right) => left === right),
  ne: /* @__PURE__ */ comparison((left, right) => left !== right),
  ge: /* @__PURE__ */ comparison((left, right) => left >= right),
  le: /* @__PURE__ */ comparison((left, right) => left <= right),
  gt: /* @__PURE__ */ comparison((left, right) => left > right),
  lt: /* @__PURE__ */ comparison((left, right) => left < right),
} satisfies Readonly<Record<string, RollFunction>>;

export type FunctionName = keyof typeof FUNCTIONS;
