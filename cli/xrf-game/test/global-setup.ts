import * as cp from "node:child_process";
import * as fs from "node:fs";

import { CLI_EXECUTABLE } from "../../xrf-cli/test/constants";

import {
  GAME_APPDATA_ROOT,
  GAME_BRIDGE_EXECUTABLE,
  GAME_E2E_OUTPUT_ROOT,
  GAME_EXECUTABLE,
  SMALL_GAME_ROOT,
} from "./constants";
import { GameTrace } from "./game-trace";
import { buildSmallGame } from "./small-game";

/**
 * States which programs the run is about to exercise, then builds the small game with them.
 */
export default function globalSetup(): void {
  fs.rmSync(GAME_E2E_OUTPUT_ROOT, { recursive: true, force: true });
  fs.mkdirSync(GAME_E2E_OUTPUT_ROOT, { recursive: true });
  // The game keeps its settings, saves and logs beside its executable.
  fs.rmSync(GAME_APPDATA_ROOT, { recursive: true, force: true });

  for (const [executable, command] of [
    [GAME_EXECUTABLE, "game:refresh"],
    [GAME_BRIDGE_EXECUTABLE, "game:refresh"],
    [CLI_EXECUTABLE, "cli:refresh"],
  ] as const) {
    if (!fs.existsSync(executable)) {
      throw new Error(
        `No executable at '${executable}'.\nRun 'npm run ${command}', or 'npm run ${command.replace("refresh", "download")}' for the nightly build.`
      );
    }
  }

  console.log();

  for (const executable of [GAME_EXECUTABLE, CLI_EXECUTABLE]) {
    console.log(cp.execFileSync(executable, ["--version"], { encoding: "utf8", windowsHide: true }).trim());
  }

  console.log();

  try {
    buildSmallGame(SMALL_GAME_ROOT);
  } finally {
    new GameTrace("small-game").keepLogs();
  }
}
