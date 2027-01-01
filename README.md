# diceglot-avrae

Reads the dice notation of Avrae, the Discord bot for D&D, for [diceglot](https://github.com/paulosincos/diceglot), a dice engine for JavaScript and TypeScript: `3d8kh2`, `5d6mi3`, `(2d8, 1d12 + 1)kh1`, `1d20 + 4 >= 13`.

This is an independent project, not affiliated with, endorsed by or sponsored by Avrae, D&D Beyond or Wizards of the Coast. The names belong to their owners, and are used here only to say which notation this is. The package was written from the public documentation, has none of the code of Avrae, and was not compared with rolls made in it. It is not a bot, and it does not talk to Discord.

## Install

```sh
npm install diceglot diceglot-avrae
```

It needs version 2 of diceglot, from 2.5.0 on.

## Use

Give the notation to the engine, alone or with others:

```ts
import { createEngine, random, rpgdiceroller } from 'diceglot';
import { avrae } from 'diceglot-avrae';

const engine = createEngine({ notation: [avrae, rpgdiceroller] });

const attack = engine.roll('2d20kh1 + 6 >= 17 longbow', {
  random: random.sequence([0.3, 0.6]),
});
attack.text; // → '2d20kh1 + 6 >= 17 = [7d, 13] + 6 >= 17 = 1 (longbow)'
attack.total; // → 1
```

The package exports one thing, `avrae`, and `diceglot` is a peer dependency: the program and the notation must use the same copy of the engine.

## Documentation

- [The notation](docs/notation.md): what can be written, what differs, and what the documentation leaves in doubt.
- [Safeguards](docs/safeguards.md), [decisions](docs/decisions.md) and [compromises](docs/compromises.md): the limits and the choices behind the code.
- [The guides of diceglot](https://github.com/paulosincos/diceglot/tree/main/docs): results, errors, limits, dice from outside and editing a roll work here as in any notation.

## Roadmap

This is a guide of direction, not a commitment: there is no promise and no date, and the order says nothing.

- **Compare with Avrae.** Roll the [points in doubt](docs/notation.md#in-doubt) in it, and follow what it does.
- **The dice of `ra` beside the others.** Today the breakdown shows them after the text of the operation. It needs a change in diceglot, where a modifier cannot add dice.
- **The total of each annotation**, such as how much of `2d6 [cold] + 1d8 [acid]` is acid. Today an annotation only shows in the text. It needs a change in diceglot.

Ideas and use cases are welcome in the [issues](https://github.com/paulosincos/diceglot-avrae/issues).

## Versions

The package follows [semantic versioning](https://semver.org), at its own pace: its version says nothing about the one of the engine. The `peerDependencies` say which versions of `diceglot` it works with, now any 2.x from 2.6.0 on.

- **Major:** an export leaves or changes, a formula that was read is refused or means something else, the same random numbers give another result, or the package needs a new major version of `diceglot`.
- **Minor:** a new export, a new formula that is read, or a newer 2.x of `diceglot` is needed.
- **Patch:** a fix. A formula that did not do what Avrae does, such as one of the [points in doubt](docs/notation.md#in-doubt), may change its result, and the [CHANGELOG](https://github.com/paulosincos/diceglot-avrae/blob/main/CHANGELOG.md) says so.

## Development

The tests use [diceglot](https://github.com/paulosincos/diceglot) from a folder beside this one. Clone it there, run `npm ci && npm run build` in it, and then `npm ci` here. It needs Node 22.18 or later.

```sh
npm run check   # types
npm run lint
npm test
npm run test:coverage   # with its floors
npm run build
npm run test:package    # the packed file, as a program gets it
```

## License

[MIT](LICENSE).
