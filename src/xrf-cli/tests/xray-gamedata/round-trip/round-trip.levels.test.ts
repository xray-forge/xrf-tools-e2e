import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { resource } from "#/xrf-cli/test/constants";
import { envelopeAt } from "#/xrf-cli/test/envelope";
import { ENGINE_MATERIALS, writeGameMaterials } from "#/xrf-cli/test/game-materials";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const LEVEL = "levels/chain";
const RECIPE = "spawns/all.spawn/game_spawn.ltx";

/**
 * A level and the game spawn built from it through the tree-level commands: `levels/chain`'s scene and a recipe naming
 * it, added to a decompiled library of materials, shaders and textures, compiled into a gamedata, decompiled back into
 * rawdata and compiled again. Then a compile with nothing changed, a light of the scene edited and everything compiled
 * and compared by its light, the actor moved, the level's AI map deleted from the gamedata and then with the store, the spawn's recipe edited and only the level compiled,
 * a check, a spawn whose recipe names a level no one compiles, and another profile over what the first left.
 *
 * Every compile is a draft, traced wherever this machine traces, so the level's files are held to each other and their
 * bytes not recorded.
 */
describe("gamedata round trip of a level and its spawn", () => {
  const box = new Sandbox(__filename);

  let decompile: CliResult;
  let compare: CliResult;
  let otherProfile: CliResult;
  let targeted: CliResult;
  let recipe: string;
  let light: string;
  let spawn: string;

  const report = (name: string): unknown => envelopeAt(box.at(`${name}.json`)).result;
  const run = (name: string, command: string, args: Array<string>, expectExit: number = 0): CliResult =>
    box.run(`xray-gamedata ${command}`, [...args, "--report", box.at(`${name}.json`)], { expectExit });
  const compile = (
    name: string,
    source: string,
    destination: string,
    expectExit: number = 0,
    args: Array<string> = []
  ): CliResult =>
    run(name, "compile", [box.at(source), "--dest", box.at(destination), "--profile", "dev", ...args], expectExit);

  beforeAll(() => {
    box.copyIn(resource("levels/chain/gamedata"), "library");
    writeGameMaterials(box.at("library/gamemtl.xr"), ENGINE_MATERIALS);
    run("library", "decompile", [box.at("library"), "--dest", box.at("authored")]);
    fs.cpSync(resource("levels/chain/rawdata"), box.at("authored"), { recursive: true });
    box.write(`authored/${RECIPE}`, "[game_spawn]\nlevels = chain\n");

    compile("authored", "authored", "gamedata");
    decompile = run("decompile", "decompile", [box.at("gamedata"), "--dest", box.at("rawdata")]);
    recipe = fs.readFileSync(box.at(`rawdata/${RECIPE}`), "utf8");
    compile("compile", "rawdata", "again");
    compare = run("compare", "compare", [box.at("again"), "--reference", box.at("gamedata")], 3);

    otherProfile = box.run("xray-gamedata compile", [box.at("rawdata"), "--dest", box.at("again")], { expectExit: 1 });
    compile("unchanged", "rawdata", "again");
    light = fs.readFileSync(box.at(`rawdata/${LEVEL}/light.part`), "utf8");
    box.write(`rawdata/${LEVEL}/light.part`, light.replace(/(brightness\s*=\s*)1\.0+/, "$10.500000"));
    compile("relit", "rawdata", "again");
    run("relit-compare", "compare", [box.at("again"), "--reference", box.at("gamedata")], 3);
    spawn = fs.readFileSync(box.at(`rawdata/${LEVEL}/spawn.part`), "utf8");
    box.write(`rawdata/${LEVEL}/spawn.part`, spawn.replaceAll("-3.500000", "-3.000000"));
    compile("respawned", "rawdata", "again");
    fs.rmSync(box.at(`again/${LEVEL}/level.ai`));
    compile("remapped", "rawdata", "again");
    fs.rmSync(box.at("again/.xrf-build"), { recursive: true });
    fs.rmSync(box.at(`again/${LEVEL}/level.ai`));
    compile("unstored", "rawdata", "again");
    box.write(`rawdata/${RECIPE}`, "[game_spawn]\nlevels = chain, missing\n");
    targeted = compile("targeted", "rawdata", "again", 3, ["--levels", "chain"]);
    compile("check", "rawdata", "again", 3, ["--check"]);
    compile("missing", "rawdata", "again", 3);
  });

  it("should compile a scene into the files of its level and a recipe into the spawn of it", () => {
    expect(report("authored")).toMatchObject({
      rules: { gameSpawn: { written: 1 }, level: { written: 15 } },
      refused: [],
      orphans: [],
      incomplete: [],
    });

    for (const name of ["level", "level.geom", "level.cform", "level.ai", "level.details", "level.spawn"]) {
      expect(fs.existsSync(box.at(`gamedata/${LEVEL}/${name}`))).toBe(true);
    }

    for (const name of ["build.prj", "build.aimap", "build.details"]) {
      expect(fs.existsSync(box.at(`gamedata/${LEVEL}/${name}`))).toBe(false);
    }
  });

  it("should hold the level as its scene and the spawn as the levels it is of", () => {
    expect(report("decompile")).toMatchObject({
      rules: { gameSpawn: { written: 1 } },
      // No `.dm` of the library draws the grass, so the grid stays as it is.
      unconverted: [{ path: "levels\\chain\\build_details.dds" }, { path: "levels\\chain\\level.details" }],
      refused: [],
      incomplete: [],
    });
    expect(recipe.replaceAll("\r\n", "\n")).toBe("[game_spawn]\nlevels = chain\n");
    expect(fs.existsSync(box.at("rawdata/levels/chain.level"))).toBe(true);
    expect(fs.existsSync(box.at(`rawdata/${LEVEL}/level`))).toBe(false);
  });

  it("should compile the decompiled tree into the same gamedata but for a sector the scene now names", () => {
    expect(report("compare")).toMatchObject({
      different: [{ path: "levels\\chain\\level.ltx", reason: "the reference has no [sub_level_map] 0" }],
      missing: [],
      extra: [],
    });
  });

  it("should leave what nothing changed, build only the targets, and name what it leaves stale", () => {
    expect(report("unchanged")).toMatchObject({
      rules: {
        gameSpawn: { written: 0, current: 1 },
        // The decompile kept two of the level's 15 files as they are.
        level: { written: 0, current: 13 },
        kept: { written: 0, current: 8 },
      },
      stale: [],
    });

    const stale = [{ path: "spawns\\all.spawn", reason: "spawns/all.spawn/game_spawn.ltx changed" }];

    expect(report("targeted")).toMatchObject({ rules: { level: { written: 0, current: 13 } }, stale });
    expect(report("targeted")).not.toHaveProperty("rules.gameSpawn");
    expect(report("check")).toMatchObject({ rules: { level: { current: 13 } }, stale, refused: [], orphans: [] });
  });

  it("should rebuild only the level a light of its scene changed, the spawn and library as they were", () => {
    const relit = report("relit") as { rules: { level: { written: number } } };

    expect(light).toMatch(/brightness\s*=\s*1\.0+/);
    expect(relit).toMatchObject({
      rules: {
        gameSpawn: { written: 0, current: 1 },
        level: { current: 0 },
        kept: { written: 0, current: 8 },
        model: { written: 0, current: 1 },
      },
      stale: [],
      refused: [],
    });
    // Which of the level's files the dimmer light changes depends on how this machine traces; some always do.
    expect(relit.rules.level.written).toBeGreaterThan(0);
  });

  it("should measure the dimmer light on the level's surfaces, wherever each bake placed its lightmaps", () => {
    const { different } = report("relit-compare") as { different: Array<{ path: string; reason?: string }> };
    const [first, ...others] = different.filter(({ path }) => /^levels\\chain\\(level\.geom|lmap#.+\.dds)$/.test(path));

    expect(first?.reason).toMatch(
      /^its lightmapped surfaces' light is the same at [\d.]+% of [1-9]\d* points, .*, the worst [1-9]\d* apart/
    );

    for (const { reason } of others) {
      expect(reason).toBe(`its level's light is measured on ${first?.path}`);
    }
  });

  it("should rebuild the level's build alone where an edit leaves the built geometry as it was", () => {
    expect(spawn).toContain("-3.500000");
    expect(report("respawned")).toMatchObject({
      // The moved actor rewrites `level.spawn` alone; the geometry, its light and the AI map are left.
      rules: { gameSpawn: { written: 1 }, level: { written: 1, unchanged: 4, current: 8 } },
      stale: [],
      refused: [],
    });
  });

  it("should rebuild the AI map alone from what the last compile stored, the geometry and light left", () => {
    expect(report("remapped")).toMatchObject({
      rules: { level: { written: 1, current: 12 } },
      stale: [],
      refused: [],
    });
    expect(fs.existsSync(box.at(`again/.xrf-build/${LEVEL}/build.prj`))).toBe(true);
    expect(fs.existsSync(box.at(`again/${LEVEL}/level.ai`))).toBe(true);
  });

  it("should build again the parts whose files the store lost before the one that reads them", () => {
    const unstored = report("unstored") as { rules: { level: { written: number } } };

    // The AI map reads what the build and the geometry hand on, so both run again for it: no part is left current.
    expect(unstored).toMatchObject({ rules: { level: { current: 0 } }, stale: [], refused: [] });
    expect(unstored.rules.level.written).toBeGreaterThan(0);
    expect(fs.existsSync(box.at(`again/${LEVEL}/level.ai`))).toBe(true);

    for (const name of ["build.prj", "build.aimap", "build.cform"]) {
      expect(fs.existsSync(box.at(`again/.xrf-build/${LEVEL}/${name}`))).toBe(true);
    }
  });

  it("should refuse a spawn of a level it does not compile, and another profile over a draft", () => {
    expect(report("missing")).toMatchObject({
      refused: [{ path: "spawns\\all.spawn", reason: expect.stringContaining("levels\\missing\\level.ai") }],
    });
    expect(otherProfile.stderr.join("\n")).toContain("the profile dev");
  });

  it("should print what it did", () => {
    expect([decompile, compare, targeted].map((result) => result.stdout)).toMatchSnapshot();
  });
});
