import * as fs from "node:fs";
import * as path from "node:path";

import { describe, expect, it } from "@jest/globals";

import { GAME_RESOURCES_ROOT } from "#/xrf-game/test/constants";

const MAX_BYTES: number = 1024 * 1024;

describe("small game's resources", () => {
  it("should stay under one megabyte, as the small game holds nothing of a real one", () => {
    const bytes: number = fs
      .readdirSync(GAME_RESOURCES_ROOT, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .reduce((total, entry) => total + fs.statSync(path.join(entry.parentPath, entry.name)).size, 0);

    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(MAX_BYTES);
  });
});
