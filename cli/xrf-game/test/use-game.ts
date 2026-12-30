import * as path from "node:path";

import { afterAll, afterEach, beforeAll, beforeEach, expect } from "@jest/globals";

import { Game } from "./game";
import { GameTrace } from "./game-trace";

/** Limit of a launch: the bridge gives up on a game after five minutes, and a first run compiles its shaders. */
const LAUNCH_LIMIT_MS: number = 330_000;

/** Limit of a quit: the bridge's for the game to exit, and the client's for the bridge. */
const QUIT_LIMIT_MS: number = 120_000;

/**
 * Plays one game through the tests of a file, each from a new game.
 *
 * @remarks
 * The game is launched before the first test and quit after the last, which fails when the game logged an error or did not exit cleanly. The
 * run's trace is named after the file (`GameTrace`).
 *
 * @returns The game, which the tests may use once they run.
 */
export function useGame(): Game {
  const { testPath = "" } = expect.getState();
  const trace: GameTrace = new GameTrace(path.basename(testPath, ".test.ts"));
  const game: Game = new Game(trace);
  const getTitle = (): string => expect.getState().currentTestName ?? "";

  beforeAll(() => game.launch(), LAUNCH_LIMIT_MS);

  beforeEach(async () => {
    trace.openTest(getTitle());
    await game.startNew();
  });

  afterEach(() => game.takePicture(getTitle()));

  afterAll(async () => {
    try {
      await game.quit();
    } finally {
      trace.keepLogs();
    }
  }, QUIT_LIMIT_MS);

  return game;
}
