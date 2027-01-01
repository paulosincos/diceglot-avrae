/** What follows an operator: `6`, `h2`, `l1`, `>4` or `<3`. */
export interface Selector {
  readonly kind: '=' | '>' | '<' | 'h' | 'l';
  readonly number: number;
  /** Where it is in the text that was read. */
  readonly start: number;
  readonly end: number;
}

/** The operators of the notation. */
export type Operator = 'k' | 'p' | 'rr' | 'ro' | 'ra' | 'e' | 'mi' | 'ma';

/** An operator and what it takes: `k5k6` is one operation with two selectors. */
export interface Operation {
  readonly op: Operator;
  readonly selectors: readonly Selector[];
  readonly start: number;
  readonly end: number;
}

const OPERATION = /(rr|ro|ra|mi|ma|k|p|e)([hl<>]?)(\d+)/y;

/** The operations that are written from `from` on, one after the other. */
export function readOperations(text: string, from: number): Operation[] {
  const found: { op: Operator; selectors: Selector[]; start: number; end: number }[] = [];
  OPERATION.lastIndex = from;
  for (let start = from, match = OPERATION.exec(text); match; start = OPERATION.lastIndex, match = OPERATION.exec(text)) {
    const [, name, kind, digits] = match;
    const op = name as Operator;
    const end = OPERATION.lastIndex;
    const selector: Selector = { kind: (kind || '=') as Selector['kind'], number: Number(digits), start: start + op.length, end };
    const last = found[found.length - 1];
    if (last?.op === op) {
      last.selectors.push(selector);
      last.end = end;
    } else {
      found.push({ op, selectors: [selector], start, end });
    }
  }
  return found;
}

export const isExtreme = ({ kind }: Selector): boolean => kind === 'h' || kind === 'l';

/** The `count` dice with the highest or the lowest values. With equal values, the ones rolled first. */
function extremes<T extends { readonly value: number }>(kept: readonly T[], count: number, sign: 1 | -1): readonly T[] {
  return count > 0 ? [...kept].sort((a, b) => sign * (a.value - b.value)).slice(0, count) : [];
}

/**
 * The pieces that at least one of the selectors takes among `kept`, in the same order. With equal values, `h` and `l` take the ones rolled first.
 * Safeguard SA4 (docs/safeguards.md): of each kind only the widest selector matters (`h3` has the dice of `h1`), so the dice are not read again for each one.
 */
export function select<T extends { readonly value: number }>(kept: readonly T[], selectors: readonly Selector[]): T[] {
  const numbers = (kind: Selector['kind']): number[] => selectors.filter((selector) => selector.kind === kind).map(({ number }) => number);
  const equal = new Set(numbers('='));
  const over = Math.min(Infinity, ...numbers('>'));
  const under = Math.max(-Infinity, ...numbers('<'));
  const ranked = new Set([...extremes(kept, Math.max(0, ...numbers('h')), -1), ...extremes(kept, Math.max(0, ...numbers('l')), 1)]);
  return kept.filter((piece) => {
    const { value } = piece;
    return equal.has(value) || value > over || value < under || ranked.has(piece);
  });
}
