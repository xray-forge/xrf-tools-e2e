import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { resource } from "#/xrf-cli/test/constants";
import { envelopeAt } from "#/xrf-cli/test/envelope";
import { ENGINE_MATERIALS, writeGameMaterials } from "#/xrf-cli/test/game-materials";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * What `level render-map` says before it draws, on the synthetic level `levels/chain` compiled without its light.
 *
 * Nothing here draws, since a map needs a GPU: a dry run reads the level and plans its map, and a refusal ends earlier.
 */
describe("level render-map", () => {
  const box = new Sandbox(__filename);

  const plan = (level: string, destination: string, options: Array<string>, expectExit: number): CliResult =>
    box.run(
      "level render-map",
      [
        box.at("gamedata"),
        "--source",
        "directory",
        "--level",
        level,
        "--dest",
        box.at(destination),
        "--dry-run",
        ...options,
      ],
      { expectExit }
    );

  beforeAll(() => {
    const level: string = box.at("gamedata/levels/chain");

    box.copyIn(resource("levels/chain/rawdata"), "rawdata");
    box.copyIn(resource("levels/chain/gamedata"), "gamedata");
    writeGameMaterials(box.at("gamedata/gamemtl.xr"), ENGINE_MATERIALS);
    box.run("xray-level build", [
      box.at("rawdata/levels/chain.level"),
      "--dest",
      level,
      "--game-materials",
      box.at("gamedata/gamemtl.xr"),
    ]);
    box.run("xray-level compile", [
      level,
      "--steps",
      "geometry",
      "--quality",
      "draft",
      "--backend",
      "cpu",
      "--gamedata",
      box.at("gamedata"),
    ]);
  });

  it("should plan the map of the asked size and area without writing it", () => {
    const report: string = box.at("plan.json");

    expect(plan("CHAIN", "maps", ["--size", "512", "--rect", "-6,-6,6,6", "--report", report], 0)).toMatchSnapshot();
    expect(envelopeAt(report).result).toMatchSnapshot({ maps: [{ destination: expect.any(String) }] });
    expect(fs.existsSync(box.at("maps"))).toBe(false);
  });

  it("should list the levels there are when none has the name", () => {
    expect(plan("zaton", "maps", [], 1)).toMatchSnapshot();
  });

  it("should keep an existing map unless forced", () => {
    fs.mkdirSync(box.at("existing"));
    fs.writeFileSync(box.at("existing/map_chain.png"), "a map");

    expect(plan("chain", "existing", [], 1)).toMatchSnapshot();
    plan("chain", "existing", ["--force"], 0);
    expect(fs.readFileSync(box.at("existing/map_chain.png"), "utf8")).toBe("a map");
  });
});
