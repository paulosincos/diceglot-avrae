# The notation

The name of the notation in the engine is `avrae`. Avrae rolls its dice with a library called d20, and the rules come from the public documentation of that library, read in December 2026: its [guide](https://d20.readthedocs.io/en/latest/start.html) and its [reference](https://d20.readthedocs.io/en/latest/expression.html).

## A formula

| Part | Examples |
| --- | --- |
| Dice | `2d8`, `d12`, `1d%` |
| Calculations | `1d8 + 2 * 3`, `-(1d8 + 2)`, `2.5 * 4` |
| Divisions | `1d8 / 3`, `1d8 // 3`, `1d8 % 3` |
| Comparisons | `1d20 + 4 >= 13`, `1d6 != 1d6` |
| Sets | `(2d8, 1d12 + 1)`, `(2d8,)`, `()` |
| An annotation, which shows in the text | `2d6 [cold]` |
| A comment, at the end | `1d20 stealth` |

The letters are small: `1D20` and `4d6KH3` are refused.

The order is the usual one: signs, then `*`, `/`, `//` and `%`, then `+` and `-`, and the comparisons last.

- **The total has no fraction.** It is rounded toward zero, once, at the end: `7 / 2` is 3, and `7 / 2 * 2` is 7.
- **`//`** divides and rounds down.
- **A comparison** is worth 1 when it is true, and 0 when it is not, so it can be a part of a calculation: `(1d20 + 4 >= 13) * 8`.

## Operations

An operation is an operator and a selector, just after the dice or the set, with no space. They act from left to right.

| Operation | What it does |
| --- | --- |
| `kh2`, `kl2` | keeps the two highest, or the two lowest |
| `pl1`, `ph1` | drops the lowest, or the highest |
| `k>3`, `p2` | keeps the values above 3, drops the ones that are 2 |
| `ro<3` | rolls again, once, the dice below 3 |
| `rr1` | rolls the ones again until no die shows a 1 |
| `ra8` | rolls one more die when some die shows an 8, and adds it |
| `e8` | rolls one more die for each 8, and for each 8 of the new ones |
| `mi3`, `ma5` | a lower value becomes 3, a higher one becomes 5 |

| Selector | What it takes |
| --- | --- |
| `5` | the values that are 5 |
| `>5`, `<5` | the values above 5, or below it |
| `h2`, `l2` | the two highest, or the two lowest |

- **Every operator takes every selector,** but `mi` and `ma`, which take only a number, and `rr`, which does not take `h` or `l`: there is always a highest die, so it would never end.
- **A selector looks at what is still kept,** after the operations before it.
- **The same operator twice in a row** is one operation with two selectors: `6d6k5k6` keeps the fives and the sixes.
- **A modifier of the program** ([Extending](https://github.com/paulosincos/diceglot/blob/main/docs/guides/extending.md)) comes after all the operations. It does not go with `ra`, nor with `e` with `h` or `l`. Its name cannot be an operator, alone or with `h` or `l`.

## Sets

A set compares the total of each expression in it, and takes `k` and `p`. With no operation, it is the sum.

- **A comma makes the set.** `(4d8,)` has one piece, the total of the four dice. `(4d8)` is only `4d8`, so `(4d8)kh1` keeps one die.
- **The other operators are for dice.** Write them inside: `(3d8mi2, 1d12)kh1`. After the parentheses of dice they work too, because `(3d8)mi2` is `3d8mi2`.

## What is refused

- **`mi` and `ma` with a selector that is not a number,** such as `mih1`, and `rrh1` or `rrl1`.
- **An operation after a calculation in parentheses,** such as `(1d8 + 2)kh1`: the reference gives the operations only to dice and to sets. For a set of one, write the comma: `(1d8 + 2,)kh1`.
- **A piece of a roll after a space,** such as `4d8 kh3`: it would be a comment, and the total would be wrong without a word. When it is a comment, write `\` before it: `1d20 \d20 of my brother`. So are `4d6 KH3` and `1 d 20`. Farther on in the comment, as in `1d8 slashing + 2d6`, the formula rolls, and `outcome.notes` says that the piece was not rolled.
- **A comparison with one `=`,** such as `4d8 = 20`, for the same reason. Here it is `==`.

## What differs

- **What the bot reads around the formula** is for the program: the commands, `adv` and `dis`, and the values of a character. This package reads the formula, so in `1d20 adv` the `adv` is a comment. For an advantage, write `2d20kh1`.
- **`ra`, and `e` with `h` or `l`,** show their new dice after the text of the operation: `2d8ra8 = [8, 3]ra8[5] = 16`.
- **A total that can have a fraction,** with a `/` or a number such as `2.5`, is one part in [`edit`](https://github.com/paulosincos/diceglot/blob/main/docs/guides/editing-a-roll.md), and not one part for each term.
- **A comparison is one part in `edit`,** with all that is in it. A part that is added comes after it, so it joins the number on the right: `1d20 + 4 >= 14` with a `10` more is `1d20 + 4 >= 14+10`. Put a bonus in the formula before the comparison.
- **The breakdown** has the format of diceglot.
- **An average** is of the engine, and the bot has none. Each die is worth its middle value, so `k>3` and `p1` look at that value, what rolls more dice is left out, and a comparison is refused.

## In doubt

The documentation does not say, and nobody compared the package with Avrae yet. This is what the package does until then:

| Point | What happens here |
| --- | --- |
| `//` and `%` with a number below zero | `-7 // 2` is -4 and `-7 % 4` is 1: the division goes down, and the remainder has the sign of the number on the right |
| A comparison of a comparison, as in `3 > 2 > 1` | From left to right, so it is `1 > 1` |
| The same operator twice in a row | One operation, because the reference says that an operation has a list of selectors |
| The die that an `e` brings | It can bring another one |
| `eh1` when the new die is the highest | It brings one more die. Each die does it once |
| `h1` when two dice are the same | The one that was rolled first |
| A comment | Any text after a space, that does not look like a piece of a roll |
