import * as cp from "node:child_process";
import * as path from "node:path";

import { describe, expect, it } from "@jest/globals";

import { GAME_EXECUTABLE, GAME_RESOURCES_ROOT, SMALL_GAME_ROOT } from "#/xrf-game/test/constants";

interface IScenarioReport {
  name: string;
  isPassed: boolean;
}

/**
 * Scenarios beside the small game, which it plays without a window.
 */
describe("scenarios", () => {
  const scenarios: string = path.resolve(GAME_RESOURCES_ROOT, "./scenarios");

  const run = (...parameters: Array<string>): cp.SpawnSyncReturns<string> =>
    cp.spawnSync(
      GAME_EXECUTABLE,
      ["run-scenarios", scenarios, ...parameters, "--root", SMALL_GAME_ROOT, "--no-cache"],
      {
        encoding: "utf8",
        windowsHide: true,
      }
    );

  it("should all pass", () => {
    const { status, stdout } = run("--json");
    const reports: Array<IScenarioReport> = JSON.parse(stdout);

    expect(reports.filter((report) => !report.isPassed)).toEqual([]);
    expect(reports.length).toBeGreaterThan(0);
    expect(status).toBe(0);
  });

  it("should name the closest scenario when one is unknown", () => {
    const { status, stdout, stderr } = run("--name", "jacket_is_given_beside_an_efect");

    expect(stdout).toBe("");
    expect(stderr).toContain("did you mean 'jacket_is_given_beside_an_effect'?");
    expect(status).toBe(1);
  });
});
