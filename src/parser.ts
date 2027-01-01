import { DiceError, MAX_NUMBER, TextReader, isDigit, isNameStart, message, notesOfComment } from 'diceglot';
import type { Comparison, DiceInput, FormulaNode, Notation, ReadContext, NotedReading, Span, StepInput, Target } from 'diceglot';
import { FUNCTIONS } from './functions.ts';
import type { FunctionName } from './functions.ts';
import { keepOrDrop, rerollExtremes } from './modifiers.ts';
import { isExtreme, readOperations } from './selectors.ts';
import type { Operation, Selector } from './selectors.ts';

/*
 * Parser of the dice notation of Avrae, written from the public documentation of d20, the library that rolls its dice.
 * `docs/notation.md` says what each part does, and what the documentation leaves in doubt.
 *
 *   formula   := compare [space comment]
 *   compare   := sum (('==' | '!=' | '>=' | '<=' | '>' | '<') sum)*
 *   sum       := product (('+' | '-') product)*
 *   product   := signed (('*' | '//' | '/' | '%') signed)*
 *   signed    := ('+' | '-')* value
 *   value     := (number | dice | set) ('[' text ']')*
 *   dice      := [integer] 'd' (integer | '%') operation*
 *   set       := '(' [compare (',' compare)* [',']] ')' operation*
 *   operation := ('k' | 'p' | 'rr' | 'ro' | 'ra' | 'e' | 'mi' | 'ma') ['h' | 'l' | '>' | '<'] integer
 */

const COMPARISONS = { '==': 'eq', '!=': 'ne', '>=': 'ge', '<=': 'le', '>': 'gt', '<': 'lt' } as const satisfies Record<string, FunctionName>;

const COMPARES = ['==', '!=', '>=', '<=', '>', '<'] as const;

const OPERATORS = ['k', 'p', 'rr', 'ro', 'ra', 'e', 'mi', 'ma'];

/** The names that a modifier of the program cannot have: the parser reads `kh` before it looks at the modifiers of the program. */
const MODIFIERS = OPERATORS.flatMap((op) => [op, `${op}h`, `${op}l`]);

// Safeguard SA1 (docs/safeguards.md): the documentation gives no end to `e` and `rr`, so the limits of the roll are the end.
const ENDLESS = MAX_NUMBER;

function parse(text: string, context: ReadContext): NotedReading {
  // Safeguards S5 and S21 (docs/safeguards.md): the length is checked before anything is read.
  if (text.length > context.limits.length) throw new DiceError(message('tooLong', { max: context.limits.length }));
  return new Parser(text, context).run();
}

class Parser {
  private readonly r: TextReader;
  private readonly context: ReadContext;
  private depth = 0;
  /** Something in the formula can give a fraction. */
  private fraction = false;

  constructor(text: string, context: ReadContext) {
    this.r = new TextReader(text);
    this.context = context;
  }

  run(): NotedReading {
    const { r } = this;
    r.skipSpaces();
    if (r.done) throw new DiceError(message('empty'));
    const start = r.position;
    const tree = this.compare();
    const end = r.position;
    this.comment(end);
    // A piece of a roll farther on in the comment does not stop the roll, and the person is told.
    const notes = notesOfComment(r.text, end);
    // With more beside a comparison, the more would go in its target.
    const closed = tree.type === 'call' && (Object.values(COMPARISONS) as string[]).includes(tree.name);
    // The whole result is rounded, and only when it can have a fraction: a call hides the parts of the sum from `edit`.
    return { tree: this.fraction ? this.call('whole', [tree], { start, end }) : tree, end, notes, closed };
  }

  /** What is after the formula has to be a comment. */
  private comment(end: number): void {
    const { r } = this;
    r.skipSpaces();
    if (r.done) return;
    if (r.position === end) throw r.peek() === ')' ? new DiceError(message('unmatchedClose')) : r.unexpected();
    // Safeguard SA2 (docs/safeguards.md): a part of a roll that a space took away is not a comment.
    // A capital letter, and a `d` apart from its number, are pieces of a roll too.
    const lost = /^(?:\d*\s*d\s*(?:\d+|%)|(?:rr|ro|ra|mi|ma|k|p|e)[hl<>]?\d+)\S*/i.exec(r.rest());
    if (lost) throw new DiceError(message('textLooksLikeDice', { text: lost[0], pos: r.position + 1 }));
    // `4d6 = 14` was meant to be a comparison, which is `==` here. The error is the one of `4d6=14`.
    if (/^=[<>]?[-+(\s]*(?:d?\d|d%|\.\d)/.test(r.rest())) throw r.unexpected();
  }

  // Calculations. Each one leaves the cursor just after its last character.

  private compare(): FormulaNode {
    this.deeper();
    let left = this.sum();
    for (let op = this.operator(COMPARES); op; op = this.operator(COMPARES)) left = this.between(COMPARISONS[op], left, this.sum());
    this.depth--;
    return left;
  }

  private sum(): FormulaNode {
    let left = this.product();
    for (let op = this.operator(['+', '-']); op; op = this.operator(['+', '-'])) left = this.context.build.binary({ op, left, right: this.product() });
    return left;
  }

  private product(): FormulaNode {
    let left = this.signed();
    for (let op = this.operator(['*', '//', '/', '%']); op; op = this.operator(['*', '//', '/', '%'])) {
      const right = this.signed();
      if (op === '/') this.fraction = true;
      left = op === '//' ? this.between('intdiv', left, right) : this.context.build.binary({ op, left, right });
    }
    return left;
  }

  private signed(): FormulaNode {
    const { r } = this;
    r.skipSpaces();
    const start = r.position;
    const sign = r.peek();
    if (sign !== '+' && sign !== '-') return this.value();
    r.position++;
    this.deeper();
    const expr = this.signed();
    this.depth--;
    return this.context.build.sign({ sign, expr, start, end: expr.end });
  }

  /** Safeguard S6 (docs/safeguards.md): every call that can call itself again passes here first. */
  private deeper(): void {
    if (++this.depth > this.context.limits.depth) throw new DiceError(message('tooDeep'));
  }

  /** The first of `list` that comes after the spaces. Without one, the cursor does not move. */
  private operator<T extends string>(list: readonly T[]): T | undefined {
    const { r } = this;
    const from = r.position;
    r.skipSpaces();
    const found = list.find((op) => r.startsWith(op));
    r.position = found === undefined ? from : r.position + found.length;
    return found;
  }

  private between(name: FunctionName, left: FormulaNode, right: FormulaNode): FormulaNode {
    return this.call(name, [left, right], { start: left.start, end: right.end });
  }

  private call(name: FunctionName, args: readonly FormulaNode[], { start, end }: Span): FormulaNode {
    return this.context.build.call({ name, args: args.map((expr) => ({ expr, start: expr.start, end: expr.end })), start, end });
  }

  // Values

  private value(): FormulaNode {
    const { r } = this;
    const { build } = this.context;
    const start = r.position;
    const c = r.peek();
    let node: FormulaNode;
    if (c === '(') {
      node = this.set();
    } else if (c === 'd') {
      node = this.dice(null, start);
    } else if (isDigit(c) || (c === '.' && isDigit(r.peek(1)))) {
      const value = r.readNumber();
      if (!Number.isInteger(value)) this.fraction = true;
      node = build.number({ value, start, end: r.position });
      if (r.peek() === 'd') {
        if (!Number.isInteger(value)) throw new DiceError(message('wholeDice'));
        node = this.dice(node, start);
      }
    } else {
      throw c === ')' ? new DiceError(message('unmatchedClose')) : r.unexpected();
    }
    this.annotations();
    return node;
  }

  /** `[fire]`, any number of them. They stay in the text, and the breakdown shows them. */
  private annotations(): void {
    const { r } = this;
    while (this.operator(['['])) {
      const close = r.text.indexOf(']', r.position);
      if (close < 0) throw new DiceError(message('missingBracket'));
      r.position = close + 1;
    }
  }

  /** `(2d6)`, which is only `2d6`, and the sets `(1d6, 1d8)`, `(2d6,)` and `()`. */
  private set(): FormulaNode {
    const { r } = this;
    const { build } = this.context;
    const start = r.position++;
    const items: FormulaNode[] = [];
    let commas = 0;
    r.skipSpaces();
    while (!r.done && r.peek() !== ')') {
      items.push(this.compare());
      if (!this.operator([','])) break;
      commas++;
      r.skipSpaces();
    }
    r.skipSpaces();
    if (r.done) throw new DiceError(message('missingClose'));
    r.expect(')');
    const stepsStart = r.position;
    if (items.length === 0 || commas > 0) {
      const steps = [...this.operations().flatMap((operation) => this.groupSteps(operation)), ...this.external()];
      const span = { start, end: r.position };
      if (items.length === 0) return build.number({ value: 0, ...span });
      return this.group(items.length === 1 ? [this.group(items, items[0])] : items, span, steps, stepsStart);
    }
    const [only] = items;
    const operations = this.operations();
    if (operations.length === 0 && !this.context.modifiers.has(this.word())) return build.paren({ expr: only, start, end: r.position });
    return this.inside(unwrapped(only), operations, start, stepsStart);
  }

  /** Operations after parentheses with no comma: `(4d6)` is `4d6`, so they are for the dice, or for the set, that is inside. */
  private inside(node: FormulaNode, operations: readonly Operation[], start: number, stepsStart: number): FormulaNode {
    const { r } = this;
    if (node.type === 'dice') {
      const { count, faces, steps } = node;
      const operated = this.operated({ count, faces, steps, start: node.start, end: node.end }, operations, start);
      // The group only takes the text of the operations out of the breakdown.
      return operated.type === 'dice' ? this.group([operated], { start, end: r.position }, [], stepsStart) : operated;
    }
    if (node.type === 'group') {
      const steps = [...node.steps, ...operations.flatMap((operation) => this.groupSteps(operation)), ...this.external()];
      return this.context.build.group({ args: node.args, steps, stepsStart, start, end: r.position });
    }
    if (node.type === 'call' && node.name === 'operations') {
      for (const operation of operations) this.checkOperation(operation);
      this.noModifier();
      return this.call('operations', [...node.args.map(({ expr }) => expr), this.written(stepsStart)], { start, end: r.position });
    }
    // Safeguard SA3 (docs/safeguards.md): the documentation gives the operations only to dice and to sets.
    throw new DiceError(message('afterCalculation', { name: this.word() || r.slice(stepsStart, r.position), pos: stepsStart + 1 }));
  }

  /** A set. Another group sees it as one piece, so a set of one expression is a group in a group. */
  private group(items: readonly FormulaNode[], { start, end }: Span, steps: readonly StepInput[] = [], stepsStart: number | null = null): FormulaNode {
    return this.context.build.group({ args: items.map((expr) => ({ expr, start: expr.start, end: expr.end })), steps, stepsStart, start, end });
  }

  /** A die from its `d`, which is at the cursor. */
  private dice(count: FormulaNode | null, start: number): FormulaNode {
    const { r } = this;
    const at = r.position++;
    let faces: number | null = 100;
    if (r.peek() === '%') r.position++;
    else faces = r.readInteger();
    if (faces === null) throw r.done ? new DiceError(message('missingFaces', { pos: at + 1 })) : r.unexpected();
    if (faces === 0) throw new DiceError(message('noFaces'));
    return this.operated({ count, faces, start, end: r.position }, this.operations(), start);
  }

  /** The dice with their operations, which were just read. `start` is where the whole text starts, parentheses included. */
  private operated(dice: DiceInput, operations: readonly Operation[], start: number): FormulaNode {
    const { r } = this;
    // The engine has no step for these, so they are done in a function, with all that comes after them.
    const split = operations.findIndex(({ op, selectors }) => op === 'ra' || (op === 'e' && selectors.some(isExtreme)));
    const steps = [...(dice.steps ?? []), ...(split < 0 ? operations : operations.slice(0, split)).flatMap((operation) => this.diceSteps(operation))];
    // The text of the dice goes up to their last operation, unless there is a parenthesis between them.
    const joined = start === dice.start;
    if (split < 0) {
      steps.push(...this.external());
      return this.context.build.dice({ ...dice, steps, end: joined ? r.position : dice.end });
    }
    for (const operation of operations.slice(split)) this.checkOperation(operation);
    this.noModifier();
    const from = operations[split].start;
    return this.call('operations', [this.context.build.dice({ ...dice, steps, end: joined ? from : dice.end }), this.written(from)], { start, end: r.position });
  }

  /** The text from `start` on, as an argument of `operations`: the function reads it again. The number is never rolled. */
  private written(start: number): FormulaNode {
    return this.context.build.number({ value: 0, start, end: this.r.position });
  }

  // Operations

  private operations(): Operation[] {
    const { r } = this;
    const found = readOperations(r.text, r.position);
    for (const { selectors, end } of found) {
      for (const { number, start: from, end: to } of selectors) if (number > MAX_NUMBER) throw new DiceError(message('tooLarge', { number: r.slice(from, to).replace(/^\D/, '') }));
      r.position = end;
    }
    if (isNameStart(r.peek()) && !this.context.modifiers.has(this.word())) {
      const start = r.position;
      const op = OPERATORS.find((name) => r.startsWith(name) && !/^[a-z]/.test(r.rest(start + name.length).replace(/^[hl]/, '')));
      throw new DiceError(op ? message('conditionNumber', { condition: /^[a-z]+[<>]?/.exec(r.rest())?.[0] ?? op }) : message('unknownModifier', { name: r.readName(), pos: start + 1 }));
    }
    return found;
  }

  private word(): string {
    return /^[a-z]*/.exec(this.r.rest())?.[0] ?? '';
  }

  /** What comes after the function `operations` is not dice, so a modifier of the program cannot work on it. */
  private noModifier(): void {
    if (this.context.modifiers.has(this.word())) throw new DiceError(message('repeatedModifier', { name: this.word(), pos: this.r.position + 1 }));
  }

  /** The modifiers of the program, which come after the operations. */
  private external(): StepInput[] {
    const { r } = this;
    const steps: StepInput[] = [];
    for (let name = this.word(), modifier = this.context.modifiers.get(name); modifier; name = this.word(), modifier = this.context.modifiers.get(name)) {
      r.position += name.length;
      const { takes } = modifier;
      steps.push({ type: 'custom', name, modifier, number: takes === 'number' ? r.readInteger() : null, target: takes === 'target' ? this.programTarget() : null });
    }
    return steps;
  }

  private programTarget(): Target | null {
    const { r } = this;
    const start = r.position;
    const op = (['>=', '<=', '>', '<', '='] as const).find((text) => r.startsWith(text));
    if (op) r.position += op.length;
    const at = r.position;
    const value = r.readInteger();
    if (value === null) {
      if (op) throw r.unexpected();
      return null;
    }
    return { op: op ?? '=', value: this.context.build.number({ value, start: at, end: r.position }), start, end: r.position };
  }

  private groupSteps({ op, selectors }: Operation): StepInput[] {
    if (op !== 'k' && op !== 'p') throw new DiceError(message('modifierGroup', { name: op }));
    return [keepStep(op, selectors)];
  }

  private diceSteps(operation: Operation): StepInput[] {
    const { op, selectors } = operation;
    switch (op) {
      case 'k':
      case 'p':
        return [keepStep(op, selectors)];
      case 'mi':
      case 'ma':
        this.checkOperation(operation);
        return selectors.map(({ number }) => (op === 'mi' ? { type: 'clamp', low: number } : { type: 'clamp', high: number }));
      case 'ro':
      case 'rr':
        this.checkOperation(operation);
        return [selectors.some(isExtreme) ? rerollExtremes(selectors) : { type: 'reroll', among: 'kept', times: op === 'ro' ? 1 : ENDLESS, targets: this.targets(selectors) }];
      default:
        return [{ type: 'explode', among: 'kept', times: ENDLESS, targets: this.targets(selectors) }];
    }
  }

  /**
   * Safeguard SA3 (docs/safeguards.md): `mi` and `ma` take a value, and the documentation gives no meaning to another
   * selector. An `rr` of the highest or of the lowest could never end, because there is always one.
   */
  private checkOperation({ op, selectors }: Operation): void {
    const bound = op === 'mi' || op === 'ma';
    if (!bound && op !== 'rr') return;
    const wrong = selectors.find((selector) => (bound ? selector.kind !== '=' : isExtreme(selector)));
    if (!wrong) return;
    const at = wrong.start - op.length;
    const what = { text: this.r.slice(at, wrong.end), pos: at + 1 };
    throw new DiceError(bound ? message('onlyNumber', { ...what, name: op }) : message('neverEnds', { ...what, once: 'ro' }));
  }

  private targets(selectors: readonly Selector[]): Target[] {
    return selectors.map(({ kind, number, start, end }) => ({ op: kind as Comparison, value: this.context.build.number({ value: number, start: kind === '=' ? start : start + 1, end }), start, end }));
  }
}

function keepStep(op: 'k' | 'p', selectors: readonly Selector[]): StepInput {
  const [{ kind, number }] = selectors;
  if (selectors.length > 1 || (kind !== 'h' && kind !== 'l')) return keepOrDrop(op, selectors);
  return { type: op === 'k' ? 'keep' : 'drop', which: kind === 'h' ? 'high' : 'low', count: number };
}

/** What is in any number of parentheses. */
function unwrapped(node: FormulaNode): FormulaNode {
  if (node.type === 'paren') return unwrapped(node.expr);
  // Dice that had operations after their parentheses. In the set `(4d6,)`, the group is in another one.
  if (node.type === 'group' && node.args.length === 1 && node.args[0].expr.type === 'dice') return node.args[0].expr;
  return node;
}

/** The dice notation of Avrae, for the `notation` of the engine. */
export const avrae: Notation = {
  name: 'avrae',
  read: parse,
  rules: { remainderSign: 'divisor', commentMark: /^\s+\\?/ },
  functions: FUNCTIONS,
  modifierNames: MODIFIERS,
  suggestsOthers: true,
  canBeSuggested: true,
};
