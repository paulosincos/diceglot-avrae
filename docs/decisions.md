# Decisions

The choices of design of this package. An id is never reused, and a decision changes only by a new one that names it.

| Id | Decision |
| --- | --- |
| DA1 | The notation is a package of its own and uses only the public contract of diceglot ([writing a notation](https://github.com/paulosincos/diceglot/blob/main/docs/guides/writing-a-notation.md)). `diceglot` is a peer dependency. |
| DA2 | The only sources are the public documentation and, later, rolls made in Avrae. The code and the grammar of Avrae and of d20 are not read or copied for this package, and neither are the texts and the examples of their documentation: the words and the formulas here are our own. |
| DA3 | The package is `diceglot-avrae`, and the name only says which notation it reads. There is no logo, and nothing here looks official. |
| DA4 | The notation is the one of the dice. What the bot adds around it, such as `adv`, the values of a character and its commands, is for the program. |
| DA5 | What has no meaning in the documentation, or cannot be rolled as it says, is refused with an error, and never rolled in another way (SA3). |
| DA6 | The operators that the engine does not have are functions of the notation: the comparisons, `//`, `ra`, and `e` with `h` or `l`. A formula cannot call them by a name. |
| DA7 | The total is rounded in the whole formula, and only when it can have a fraction: the other formulas keep their parts in `edit`. An average keeps its fraction. |
| DA8 | The first version changes nothing in diceglot. What needs a change there is in the roadmap of the README. |
| DA9 | The package follows [semantic versioning](../README.md#versions) from 2.0.0 on, at its own pace. It starts at 2.0.0, as the other notations did, and after that the numbers are not kept equal. A point in doubt that turns out to be wrong is a fix, and so a patch. |
| DA10 | Every error has a code of diceglot, `message(code, values)`, so a program can say it in another language ([S70](https://github.com/paulosincos/diceglot/blob/main/docs/safeguards.md#s70-every-error-of-the-engine-and-of-a-notation-has-a-code) of diceglot). A new kind of error gets its code there first, and the lint fails on one that is only a text. |
| DA11 | One `=` and a value after a space is refused, and not taken as a comment, which widens SA2. A person who writes `4d8 = 20` wants to compare, and got the total of the dice without a word. The error is the one of `4d8=20`, because to join the text to the formula, as the other error of SA2 says, does not help. |
| DA12 | After a space, `4d6 KH3` and `1 d 20` are refused too, which widens SA2 again. Before, they were a comment, and the total was wrong without a word. A comment such as `K9 attack` needs a `\` before it now. Words with no number after the letter, such as `D&D`, are still a comment. |
| DA13 | The names `kh`, `pl`, `eh` and the others with a selector are of the notation too, so a modifier of the program cannot have them. Before, it could, and it never ran. |
| DA14 | A free text with a piece of a roll in it, such as the `+ 2d6` of `1d8 slashing + 2d6`, gives a note in `outcome.notes` and still rolls. To refuse it would be a major version, because a comment may have a number in it. |
| DA15 | The error of another notation of the program may suggest this one (`canBeSuggested`), when it reads the formula. With `[rpgdiceroller, avrae]`, a formula that only this notation reads gave an error that did not say so. |
| DA16 | The five packages of notations have the same setup: the engine from a folder beside, so a package can use what the next version of the engine has; the types of the tests are checked; the coverage has floors; the CI tries the packed file, and runs the tests with the lowest and with the newest engine on npm that `peerDependencies` allows. To publish, one job tests and packs, and another one, which runs no code of a dependency, has the right to publish. |
| DA17 | In a list of parts, a comparison is in parentheses when it has another part beside it (`closed`, D106 of diceglot). Before, a new `1d4` beside `1d20 + 4 >= 14` went in the target, and the total was wrong with no error. |
