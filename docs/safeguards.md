# Safeguards

A safeguard is a decision that limits something for security, stability, performance, memory, parity or compatibility. Never loosen or remove one on the way to something else, not even to make a test pass. Changing one is a decision of its own, in [decisions.md](decisions.md), that cites its id.

The ids that start with S and a number are the ones of [diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/safeguards.md), where the engine keeps its own: they hold here too, and are not repeated.

| Id | Rule | Why | Where | Guarded by |
| --- | --- | --- | --- | --- |
| S5, S21 | The reader refuses a formula over `limits.length` with `tooLong` before it does anything else. | A long text must cost nothing, even to a program that calls `read` by itself. | `src/parser.ts` | `tests/notation.test.ts`, "a long text and a deep one are refused" |
| S6 | Every expression inside another one, signs included, counts in `limits.depth`, and too many give `tooDeep`. | The reader calls itself, and a deep text would overflow the stack. | `src/parser.ts` | the same test |
| SA1 | `e` and `rr` have no end of their own. The limits of the roll stop them, with `tooManyDice`. | The documentation gives no end, and a smaller one would give a wrong total without a word. The work has to grow with the dice, and not with their square: a short formula could stop a program for seconds before it got to the limit. | `src/parser.ts`, `src/modifiers.ts`, `src/functions.ts` | `tests/notation.test.ts`, "what never ends stops at the limits of the roll" |
| SA2 | After a space, a text that starts like a part of a roll is refused, and not taken as a comment, with small or capital letters and with a `d` apart from its number. So is one `=` before a value. A `\` before it says that it is one. | `4d8 kh3` would roll four dice and add them all, and nobody would see why. | `src/parser.ts` | `tests/notation.test.ts`, "a part that a space took away is not a comment" |
| SA3 | What has no meaning in the documentation, or that the engine would roll in another way, is refused: `mi` and `ma` with a selector that is not a number, `rr` with `h` or `l`, and an operation after a calculation in parentheses. | A wrong total looks like a right one. | `src/parser.ts` | `tests/notation.test.ts`, "what has no clear meaning is refused" |
| SA4 | The selectors of one operation read the dice once for each kind, and not once for each selector. | The engine counts the operation as one step over the dice (S19), however many selectors it has. A formula with 165 of them took over a second with 10 000 dice. | `src/selectors.ts` | `tests/selectors.test.ts`, "many selectors go over the dice as few times as one of each kind" |
