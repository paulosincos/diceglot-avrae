// The documentation is tested: the code of the README gives what it says, the formulas of the notation page are read or
// refused as it says, and the links to files of the package point to something.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as diceglot from 'diceglot';
import { avrae } from '../src/index.ts';
import { code, engine } from './helpers.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => readFileSync(resolve(ROOT, file), 'utf8');
const files = ['README.md', 'CHANGELOG.md', ...readdirSync(resolve(ROOT, 'docs')).map((file) => `docs/${file}`)];
const inCode = (text: string) => [...text.matchAll(/`([^`]+)`/g)].map(([, found]) => found);
const page = read('docs/notation.md');
/** The text of a part of the page, up to the next title. */
const part = (title: string) => page.split(`\n## ${title}\n`)[1]?.split('\n## ')[0] ?? '';
/** The formulas in the second column of a table, or in the first one. */
const column = (text: string, index: number) => text.split('\n').filter((line) => line.startsWith('|')).flatMap((line) => inCode(line.split('|')[index]));

test('the code of the README runs, and gives the values it says', () => {
  const [, block] = /```ts\n([\s\S]*?)```/.exec(read('README.md')) ?? [];
  let checked = 0;
  // The example has no types, so it is JavaScript once the imports are out.
  const body = block.replace(/^import .*$/gm, '').replace(/^(.+?); \/\/ → (.+)$/gm, 'equal($1, $2);');
  const equal = (actual: unknown, expected: unknown) => (checked++, assert.deepEqual(actual, expected));
  new Function('createEngine', 'random', 'rpgdiceroller', 'avrae', 'equal', body)(diceglot.createEngine, diceglot.random, diceglot.rpgdiceroller, avrae, equal);
  assert.equal(checked, 2);
});

test('the formulas at the top of the README are read', () => {
  const formulas = inCode(read('README.md').split('\n\n')[1]);
  assert.equal(formulas.length, 4);
  for (const formula of formulas) assert.equal(code(formula), null, formula);
});

test('the formulas of the notation page are read', () => {
  const formulas = column(part('A formula'), 2);
  assert.ok(formulas.length > 13);
  for (const formula of formulas) assert.equal(code(formula), null, formula);
  const [operations, selectors] = part('Operations').split('| Selector |').map((table) => column(table, 1));
  assert.ok(operations.length > 10);
  for (const operation of operations) assert.equal(code(`6d8${operation}`), null, operation);
  assert.ok(selectors.length > 4);
  for (const operator of ['k', 'p', 'ro', 'ra', 'e']) for (const selector of selectors) assert.equal(code(`6d8${operator}${selector}`), null, operator + selector);
  for (const formula of ['(1d20 + 4 >= 13) * 8', '6d6k5k6', '(4d8,)', '(4d8)kh1', '(3d8mi2, 1d12)kh1', '(3d8)mi2', '(1d8 + 2,)kh1', '1d20 \\d20 of my brother', '1d20 adv']) {
    assert.ok(page.includes(`\`${formula}\``), formula);
    assert.equal(code(formula), null, formula);
  }
});

test('what the page says that is refused is refused', () => {
  for (const formula of ['(1d8 + 2)kh1', '4d8 kh3']) {
    assert.ok(page.includes(`\`${formula}\``), formula);
    assert.notEqual(code(formula), null, formula);
  }
  for (const operation of ['mih1', 'rrh1', 'rrl1']) {
    assert.ok(page.includes(`\`${operation}\``), operation);
    assert.notEqual(code(`2d8${operation}`), null, operation);
  }
});

test('the values that the page gives are right', () => {
  const total = (formula: string) => engine.roll(formula).total;
  assert.deepEqual(['7 / 2', '7 / 2 * 2', '-7 // 2', '-7 % 4', '3 > 2 > 1'].map(total), [3, 7, -4, 1, 0]);
  const { sequence } = diceglot.random;
  assert.ok(page.includes(engine.roll('2d8ra8', { random: sequence([7.5 / 8, 2.5 / 8, 4.5 / 8]) }).text));
});

test('every link to a file, or to a part of a page, points to something', () => {
  for (const file of files) {
    for (const [, target] of read(file).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [path, anchor] = target.split('#');
      const to = path ? resolve(ROOT, dirname(file), path) : resolve(ROOT, file);
      assert.ok(existsSync(to), `${file}: ${target}`);
      if (anchor) assert.ok([...readFileSync(to, 'utf8').matchAll(/^#+ (.+)$/gm)].some(([, title]) => title.toLowerCase().replace(/ /g, '-') === anchor), `${file}: ${target}`);
    }
  }
});
