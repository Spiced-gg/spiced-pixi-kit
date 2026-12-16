# spiced-pixi-kit

Free tools and a working example for shipping a game built with [PixiJS](https://pixijs.com) to [spiced.gg](https://spiced.gg/developers). It follows the public spiced.gg developer docs. The build tools work for any host; the SDK parts need spiced.gg or the included mock.

| What | Where | What it's for |
| --- | --- | --- |
| Example | `example/` | A bare-bones SDK demo: a PixiJS 8.23.0 application, built with Vite, under one panel with a button per spiced.gg SDK call (submit a score, read the boards, save, load, report an event, unlock an achievement, use an item and the rest) that prints what came back. Between the demo and its self-test, every member of the SDK is called. |
| SDK helper | `example/src/spiced/sdk.js` | The one file that talks to `window.spiced`, typed with `@spiced-gg/sdk-types`. It checks each result's shape and turns failures into error codes. Copy it into your own game. |
| Tools | `tools/` | `@spiced-gg/dev-tools`: a local server with spiced.gg's headers and a mock SDK, a build checker (`preflight`) and a zip packer (`pack`). Runs with Node alone, no install. |
| Examples | `examples/` | `platform.json` with remote-config keys, and an anti-cheat manifest. |
| Templates | `templates/` | Scope card, playtest notes, five-beat gameplay short. |

## Requirements

- Node 22.12 or later. The tools in `tools/` need Node 22 and nothing else; Vite 8 needs 22.12 on the Node 22 line.
- npm, to install the example's PixiJS 8.23.0, Vite 8.4.2 and type-checking packages.
- Chrome, Safari or another current browser with WebGL to try the example locally.

## The stock PixiJS build on spiced.gg

PixiJS's own starter is [create-pixi.js](https://pixijs.io/create-pixi/). Its Vite template (`npm create pixi.js@2.0.0 my-game -- --template bundler-vite-js`), built with `npm run build`, passes `preflight` with 0 errors and 0 warnings: its `index.html` loads one module script by `src`, with no inline script and no `on*` attribute, and its Vite config already sets `base: './'`, so every path in the build is relative. So a PixiJS game needs no special shell for spiced.gg. This kit adds the parts the template does not have: calling the SDK safely, a mock to test against, the checks, and the packer.

Asset formats: spiced.gg serves `.json` (spritesheets and other data), `.atlas`, `.xml`, the common image formats (`.png`, `.jpg`, `.webp`, `.avif` and others) and the font formats (`.woff`, `.woff2`, `.ttf`, `.otf`), and leaves any other file out of the build. Some formats PixiJS can load are left out:

- `.fnt` bitmap fonts: export the BMFont file as `.xml` instead (PixiJS loads both), or build the font at runtime with `BitmapFont.install`.
- `.svg`: rasterise it to `.png` or `.webp`, or draw it with `Graphics`.
- Compressed textures (`.ktx2`, `.basis`, `.ktx`, `.dds`): use `.webp` or `.avif`.

`preflight` lists any file that would be left out.

## Quick start: the example

From the kit's folder:

```sh
npm ci --prefix example                       # PixiJS, Vite and the SDK types
npm run build --prefix example                # builds example/dist
node tools/dist/cli.js serve example/dist     # http://127.0.0.1:8060/
```

Open http://127.0.0.1:8060/ and press the buttons: each one makes one SDK call and prints the result. The server puts the mock SDK into the page where spiced.gg puts the real one, and serves the page under spiced.gg's script policy, so an inline script fails here as it would there. Add `?guest=1` to try it signed out, and `?config=` with URL-encoded JSON, such as `?config=%7B%22example_score%22%3A250%7D` for `{"example_score":250}`, to pretend a remote config is published.

Open http://127.0.0.1:8060/?selftest=1 to run the self-test: it calls every SDK member once against the mock and shows how many passed (20 of 20). Add `&guest=1` to check the signed-out behaviour. The self-test only runs against the mock, never on spiced.gg.

Stop the server with Ctrl+C.

## Quick start: your own PixiJS game

1. Build your game the way you already do. With Vite, keep `base: './'` in its config, as the create-pixi.js templates set it.
2. Copy `example/src/spiced/sdk.js` into your project, then call `spiced.submitScore(score)`, `spiced.save(data)` and the rest from your game code. Install `@spiced-gg/sdk-types` as a dev dependency if you want the types.
3. Check the build, then pack it with your `platform.json`:

```sh
node tools/dist/cli.js preflight path/to/dist
node tools/dist/cli.js pack path/to/dist --manifest path/to/platform.json -o my-game.zip
```

`pack` runs `preflight` first and writes no zip if `preflight` finds an error. Copy `tools/` into your own repo, or run `npx @spiced-gg/dev-tools` instead.

## Talking to the spiced.gg SDK

spiced.gg injects `window.spiced` into your `index.html` when you upload a build. Never add a `<script>` tag for it, and never ship the mock. A game that never touches the SDK is still a complete game on spiced.gg.

- **Everything may be signed out.** A free game or a demo can be played without an account. `getUser`, `save`, `load`, `submitScore`, `getScores`, `getItems` and `getAchievements` then reject with the code `no_session`; `track` does nothing; `getConfig` still works. The example runs either way and prints the `no_session` it gets.
- **Branch on `code`, not the message.** A failed call rejects with an `Error` carrying `status` and `code` (`no_session`, `rate_limited`, `network`, `request_failed`, `save_too_large`, `config_unavailable`). `describeError` in `sdk.js` shows one way to handle each.
- **Submit once, on the transition** into game over in your game, not every frame the game-over screen is up. Scores are whole numbers.
- **Remote config** can only set keys your build's `platform.json` declares. The example declares `example_score`, the score its Submit score button sends, in `examples/platform.json` and keeps its own default of 100.
- **Anti-cheat:** the example's Report event button logs `example.event` with `reportEvent`, and the log goes with the next `submitScore`. `examples/anti-cheat.json` is the matching manifest for the Anti-cheat page of your dashboard.
- **Items and achievements** exist only once you create them on your game's Items and Achievements tabs. The example uses the consumable `example_item` and the achievements `example_first` and `example_second`; until they exist, its item and achievement buttons have nothing to act on.
- **Phones:** the example's menus are HTML buttons and it steers with on-screen arrow buttons as well as the keyboard, because a phone has no keys.

The [developer docs](https://spiced.gg/developers) are the full reference.

## Uploading

```sh
npm run build --prefix example
node tools/dist/cli.js pack example/dist --manifest examples/platform.json -o spiced-pixi-kit-example.zip
```

Upload the zip as a build of your game on spiced.gg. `preflight` and the local server are test harnesses, not the platform: they check the upload rules that can be checked on your machine, and only spiced.gg decides what it accepts.

## Checking the tools

`tools/` is an unmodified copy of the published `@spiced-gg/dev-tools` package, at the version in `tools/PIN.json`. To check it:

```sh
node scripts/pin-check.mjs
```

It downloads that version from npm, checks its integrity and sha256 against `tools/PIN.json`, and compares every file with `tools/`. CI runs it on every push, along with a type check, a build of the example, `preflight`, `pack`, and the self-test in headless Chromium.

## Related

- [spiced-skills](https://github.com/Spiced-gg/spiced-skills): an Agent Skill that teaches a coding agent the same upload rules and SDK, for any engine.
- [@spiced-gg/mcp](https://github.com/Spiced-gg/spiced-mcp): an MCP server that lets an AI assistant read the public spiced.gg catalog, leaderboards and achievements. It reads public data only; it does not build or upload games.
- [spiced-phaser-kit](https://github.com/Spiced-gg/spiced-phaser-kit): the same kind of kit for Phaser.
- [spiced-three-kit](https://github.com/Spiced-gg/spiced-three-kit): the same kind of kit for three.js.
- [spiced-godot-kit](https://github.com/Spiced-gg/spiced-godot-kit): the same kind of kit for Godot 4.
- [Five Alarm](https://github.com/Spiced-gg/five-alarm): a complete open-source Godot game built with the Godot kit, from the spiced.gg Season 1 tutorial series.
- [@spiced-gg/dev-tools](https://github.com/Spiced-gg/spiced-dev-tools): the tools in `tools/`, and `@spiced-gg/sdk-types`.

## Licences

- Code (`example/`, `scripts/`, `test/`, `examples/`): MIT, copyright Kinetic Flux, LLC, see `LICENSE`.
- Templates (`templates/`): CC0, see `templates/LICENSE`.
- PixiJS (MIT, Mathew Groves and Chad Engler) is bundled into the example's build, and `tools/` is `@spiced-gg/dev-tools` (MIT); see `NOTICE.md`.
- "Spiced", "spiced.gg", Spicy and their logos are not covered by these licences. This kit is not affiliated with or endorsed by PixiJS or its authors. See `NOTICE.md`.

Issues and pull requests welcome.
