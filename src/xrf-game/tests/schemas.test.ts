import * as cp from "node:child_process";
import * as path from "node:path";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { CLI_EXECUTABLE } from "#/xrf-cli/test/constants";
import { GAME_E2E_OUTPUT_ROOT, GAME_EXECUTABLE, SMALL_GAME_ROOT } from "#/xrf-game/test/constants";

const SCHEMAS_ROOT: string = path.join(GAME_E2E_OUTPUT_ROOT, "schemas");

interface IVerifyEnvelope {
  result: { checks: Array<{ findings: Array<unknown> }>; totalDefinitions: number };
}

/**
 * The schemas the game writes, read by the command line that checks definitions without the game.
 */
describe("exported schemas", () => {
  let envelope: IVerifyEnvelope;

  beforeAll(() => {
    cp.execFileSync(GAME_EXECUTABLE, ["export-schemas", SCHEMAS_ROOT], { windowsHide: true });

    // A failed check throws with what the command wrote to stderr, which names every finding.
    const report: string = cp.execFileSync(
      CLI_EXECUTABLE,
      ["ltx", "verify", path.join(SMALL_GAME_ROOT, "definitions"), "--schemas", SCHEMAS_ROOT, "--json"],
      { encoding: "utf8", windowsHide: true }
    );

    envelope = JSON.parse(report) as IVerifyEnvelope;
  });

  it("should fit the definitions that the game plays", () => {
    expect(envelope.result.checks.flatMap((check) => check.findings)).toEqual([]);
    expect(envelope.result.totalDefinitions).toBeGreaterThan(0);
  });
});
