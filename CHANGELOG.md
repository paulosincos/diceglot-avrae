# Changelog

## Unreleased

## 2.4.0

2027-01-01

- Fixed: `4d6 KH3` and `1 d 20` are refused. Before, `KH3` and `d 20` were a comment, and the total was wrong without a word. A comment that starts so needs a `\` before it (SA2, DA12).
- Fixed: a modifier of the program cannot be called `kh`, `pl` or `eh`, because it would never run (DA13). One that is after `ra`, or after `e` with `h` or `l`, has an error that names it.
- Fixed: an operation with many selectors, such as `kh3kl2k5`, goes over the dice once for each kind of selector, and not once for each selector (SA4). Every formula gives the same result, and a long one does not keep the program busy.
- A comment with a piece of a roll in it, as in `1d8 slashing + 2d6`, has a note in `outcome.notes`, because the piece was not rolled.
- The error of another notation of the program suggests this one when it reads the formula (`otherNotation`).
- It needs diceglot 2.6.0 or later.
- For who works on the package: a new setup, the same in the five packages of notations, and a CI that tries the packed file and two versions of the engine.
- Fixed: when a roll is edited, a new part beside a comparison is added to its result. Before, the `1d4` put beside `1d20 + 4 >= 14` went in the target, and the total was wrong with no error (DA17).

## 2.3.0

2026-12-31

- It needs diceglot 2.5.0 or later.
- Fixed: the operations of a set act from left to right, as the documentation says. Before, `kh` and `kl` came first, so `(1d6, 1d8, 1d10)ph1kh1` dropped everything and gave 0.
- Fixed: a die that was dropped does not explode, and is not rolled again. Before, `4d6kh1e1` added a die for each 1 that `kh1` had dropped. A formula with `e`, `ro` or `rr` after `k` or `p` can take fewer random numbers now, and so give another result with the same seed.
- Fixed: `4d8 = 20` is refused. Before, `= 20` was a comment, and the total was the one of the dice. The comparison is `==`, and a comment that starts so needs a `\` before it (DA11).

## 2.2.0

2026-12-31

- It needs diceglot 2.4.0 or later. The errors that were only an English text have a code now, so a program can translate them: `afterCalculation`, `onlyNumber` and `neverEnds`. Before, they had the code `text`. Every formula rolls as before.

## 2.1.0

2026-12-31

- It needs diceglot 2.3.0 or later: its functions use `arg.number()` of the engine, in the place of a copy of the same lines here. Every formula rolls as before.

## 2.0.1

2026-12-30

- Nothing changes in the package. This version was made to test how it is published.

## 2.0.0

2026-12-30

The first version: the dice notation of Avrae, for diceglot 2.1.0 or later. It was written from the public documentation, and not compared with the bot yet: see the [points in doubt](docs/notation.md#in-doubt).

From here on, the package follows [semantic versioning](README.md#versions).
