import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { resource } from "#/xrf-cli/test/constants";
import { envelopeOf } from "#/xrf-cli/test/envelope";
import { ENGINE_MATERIALS, writeGameMaterials } from "#/xrf-cli/test/game-materials";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * What `level render-map` plans for levels it opens: `levels/chain` compiled with its game spawn, the same level again
 * under the name of another map, one that cannot be read and one without geometry. A dry run opens each level and starts
 * no renderer, so a machine without a GPU records the same.
 */
describe("level render-map dry run", () => {
  const box = new Sandbox(__filename);

  let plain: CliResult;
  let rectangle: CliResult;
  let geometry: CliResult;
  let annotated: CliResult;
  let annotatedOver: CliResult;
  let unreadable: CliResult;
  let unconcerned: CliResult;
  let forced: CliResult;
  let report: CliResult;
  let every: CliResult;
  let failed: CliResult;
  let weather: CliResult;
  let before: ReturnType<Sandbox["manifest"]>;

  const plan = (args: Array<string>, expectExit: number = 0, destination: string = "maps"): CliResult =>
    box.run(
      "level render-map",
      [box.at("gamedata"), "--source", "directory", "-d", box.at(destination), "--dry-run", ...args],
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
      "geometry,ai",
      "--quality",
      "draft",
      "--backend",
      "cpu",
      "--gamedata",
      box.at("gamedata"),
    ]);
    box.run("xray-spawn build", [
      box.at("gamedata"),
      "--dest",
      box.at("gamedata/spawns/all.spawn"),
      "--start",
      "chain",
    ]);

    fs.cpSync(level, box.at("gamedata/levels/placed"), { recursive: true });
    box.write(
      "gamedata/levels/placed/level.ltx",
      "[level_map]\nbound_rect = -8, -4, 8, 4\ntexture = map\\map_of_another_name\n"
    );
    box.write("gamedata/levels/placed/level.fog_vol", "no fog");
    box.write("gamedata/levels/broken/level", "not a level");
    box.write("gamedata/levels/broken/level.geom", "");
    box.write("gamedata/levels/unbuilt/level", "");
    box.write("drawn/map_chain.png", "a map drawn by hand");
    before = box.manifest();

    plain = plan(["--level", "chain", "--level", "placed"]);
    rectangle = plan(["--level", "CHAIN", "--rect", "-4,-2,4,2", "--size", "512"]);
    geometry = plan(["--level", "placed", "--area", "level-geometry"]);
    annotated = plan(["--level", "chain", "--annotate", "actor-start", "--annotate", "graph-points", "--label"]);
    annotatedOver = plan(["--level", "chain", "--annotate", "actor-start", "--annotations", "over"]);
    unreadable = plan(["--level", "placed", "--annotate", "fog-volumes", "--json"]);
    unconcerned = plan(["--level", "placed", "--annotate", "actor-start", "--json"]);
    forced = plan(["--level", "chain", "--force"], 0, "drawn");
    report = plan([
      "--level",
      "placed",
      "--size",
      "100",
      "--format",
      "dds",
      "--top",
      "1",
      "--bottom",
      "-1",
      "--json",
      "--annotate",
      "patrols",
    ]);
    every = plan(["--all-levels", "--pixels-per-metre", "10", "--json"], 1);
    failed = plan(["--level", "broken"], 1);
    weather = plan(["--level", "chain", "--weather", "storm"], 1);
  });

  it("should print the size, the area and the file of each map", () => {
    expect(plain).toMatchSnapshot();
  });

  it("should take the asked area and size, and a level named in any case", () => {
    expect(rectangle).toMatchSnapshot();
  });

  it("should take the area of the geometry in place of the one the level places", () => {
    expect(geometry).toMatchSnapshot();
  });

  it("should name the annotations beside the map, and none drawn into it", () => {
    expect(annotated.stdout.at(-1)).toBe("Would write <sandbox>/maps/map_chain.png and <sandbox>/maps/map_chain.svg");
    expect(annotatedOver.stdout.at(-1)).toBe("Would write <sandbox>/maps/map_chain.png");
  });

  it("should tell of a file that does not read when its objects are asked for", () => {
    expect(envelopeOf(unreadable).result).toMatchObject({
      maps: [{ level: "placed", unreadable: [{ name: "level.fog_vol" }] }],
    });
    expect(unreadable.stderr.join("\n")).toContain("The map of placed lacks some marks");
    expect(unconcerned.stderr.join("\n")).not.toContain("lacks some marks");
    expect(JSON.stringify(envelopeOf(unconcerned))).not.toContain("unreadable");
  });

  it("should plan over a map there is when forced", () => {
    expect(forced.stdout.at(-1)).toBe("Would write <sandbox>/drawn/map_chain.png");
  });

  it("should report a map of the size its format takes, with its annotations", () => {
    expect(envelopeOf(report)).toMatchSnapshot();
  });

  it("should plan every level with geometry at one scale and report the one that fails", () => {
    expect(envelopeOf(every)).toMatchSnapshot();
    expect(every.stderr).toMatchSnapshot();
  });

  it("should fail with the reason of the only level", () => {
    expect(failed).toMatchSnapshot();
  });

  it("should refuse a weather the game lacks", () => {
    expect(weather).toMatchSnapshot();
  });

  it("should write nothing", () => {
    expect(box.manifest()).toEqual(before);
  });
});
