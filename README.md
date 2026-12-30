<img src="https://xray-forge.github.io/xrf-book/images/xrf-tools-e2e-banner%400.5x.png" alt="XRF Tools">

# XRF Tools E2E

End-to-end suite for the `xrf-cli` command line application, the `xrf-editor` desktop editor and the `xrf-game` native
game from [xrf-tools](https://github.com/xray-forge/xrf-tools). CLI tests run real commands against a real gamedata
tree and snapshot everything the commands produced, so a change in behavior arrives as a reviewable diff rather than as
something noticed by hand. Editor tests drive the built executable through WebDriver and assert what its window shows.
Game tests play a small game made for them and assert what the running game holds.

The CLI suite is plain Jest, laid out like `xrf-engine`: tooling in `cli/`, suite content in `src/`. Gutter icons,
running a single test, the debugger, `--watch`, and `-t` filtering all work the way they do everywhere else in the
workspace. The editor suite is WebdriverIO: tooling in `cli/xrf-editor/`, specs in `src/xrf-editor/tests/`.

## Layout of `target/`

Each program has a directory of its own in ignored `target/`, such as `target/xrf-cli/`: `install/` holds the program
that `*:download` or `*:refresh` put there, and `output/` what its last run generated.

## Running

```bash
npm install
npm run cli:refresh
npm run e2e:cli
```

Without a local `xrf-tools` build, use `npm run cli:download` to fetch the current nightly development asset instead.

CLI tests and fixtures live under `src/xrf-cli/tests/` and `src/xrf-cli/resources/`. The executable
stays in ignored `target/xrf-cli/install/`. The E2E workflow downloads the current nightly development
asset there; `cli:refresh` copies a local build to the same path. Generated sandboxes, timing files, the aggregate timing
report, and Jest cache live under `target/xrf-cli/output/`, which is deleted before every run.

| Command                         | Purpose                                             |
| ------------------------------- | --------------------------------------------------- |
| `npm run cli:download`          | Download the current nightly development CLI.       |
| `npm run cli:refresh -- [path]` | Copy a local build to the ignored target path.      |
| `npm run e2e:cli`               | Run every test against the target executable.       |
| `npm run e2e:cli -- -t ogf`     | Run tests matching a name.                          |
| `npm run e2e:cli:update`        | Record target executable behavior as new snapshots. |

## Editor

Editor specs live under `src/xrf-editor/tests/` and drive ignored `target/xrf-editor/install/xrf-editor.exe` through
[tauri-driver](https://v2.tauri.app/develop/tests/webdriver/) and the Edge WebDriver matching the installed WebView2
runtime. Windows only. Install `tauri-driver` once with `cargo install tauri-driver`; the matching `msedgedriver` is
downloaded on demand. Driver logs and failure screenshots land under `target/xrf-editor/output/`.

```bash
npm run editor:refresh
npm run e2e:editor
```

| Command                            | Purpose                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------- |
| `npm run editor:download`          | Download and unpack the current nightly development editor archive.          |
| `npm run editor:refresh -- [path]` | Copy a local build's `xrf-editor.exe` and `bin/` to the ignored target path. |
| `npm run e2e:editor`               | Run the editor specs against the target executable.                          |

## Game

Game tests live under `src/xrf-game/tests/` and play a drawn game without a window, through the MCP bridge that ships
beside it. They need no installed game: each run builds the small game they play from definitions in
`src/xrf-game/resources/` and the CLI suite's `chain` level, into ignored `target/xrf-game/output/`. They run on demand only,
as the E2E workflow has no lane for them.

```bash
npm run game:refresh
npm run cli:refresh
npm run e2e:game
```

`game:download` fetches the nightly build instead, on Windows.

Each run leaves a trace in `target/xrf-game/output/trace/`, a directory for each test file: `calls.log` with every call
to the game and its answer under the test that made it, a picture at the end of each test, and the logs of the game and
its bridge. The next run deletes it, along with the settings and saves the game kept in `target/xrf-game/install/`.

| Command                          | Purpose                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------- |
| `npm run game:download`          | Download and unpack the current nightly development game archive.            |
| `npm run game:refresh -- [path]` | Copy a local build's game, MCP bridge and `bin/` to the ignored target path. |
| `npm run e2e:game`               | Build the small game and run every test against the target executable.       |
| `npm run e2e:game -- travel`     | Run the test files whose path matches a name.                                |

Everything the tests need of the small game is text in `src/xrf-game/resources/`, under a megabyte in all, which a test
checks. Nothing of a real game goes there.
