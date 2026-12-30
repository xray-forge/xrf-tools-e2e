import * as path from "node:path";

import { PROJECT_ROOT, TARGET_ROOT } from "../../xrf-cli/test/constants";

const EXTENSION: string = process.platform === "win32" ? ".exe" : "";

/** Directory of the game under test, laid out as its published archive. */
export const GAME_ROOT: string = path.resolve(TARGET_ROOT, "./xrf-game/install");

export const GAME_EXECUTABLE: string = path.resolve(GAME_ROOT, `./xrf-game${EXTENSION}`);

/** MCP bridge beside the game, which starts and drives it. */
export const GAME_BRIDGE_EXECUTABLE: string = path.resolve(GAME_ROOT, `./xrf-game-mcp${EXTENSION}`);

/** Settings, saves and logs of the game under test. */
export const GAME_APPDATA_ROOT: string = path.resolve(GAME_ROOT, "./appdata");

/** Committed sources of the small game: its configs and definitions. */
export const GAME_RESOURCES_ROOT: string = path.resolve(PROJECT_ROOT, "./src/xrf-game/resources");

/** Generated state of one run, deleted before any test starts. */
export const GAME_E2E_OUTPUT_ROOT: string = path.resolve(TARGET_ROOT, "./xrf-game/output");

/** Built tree of the small game. */
export const SMALL_GAME_ROOT: string = path.resolve(GAME_E2E_OUTPUT_ROOT, "./small-game");

/** What each test file leaves to be read afterwards, in a directory of its own. */
export const GAME_TRACE_ROOT: string = path.resolve(GAME_E2E_OUTPUT_ROOT, "./trace");
