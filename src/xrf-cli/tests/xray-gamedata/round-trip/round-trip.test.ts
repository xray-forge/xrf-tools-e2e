import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { envelopeAt } from "#/xrf-cli/test/envelope";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const FSGAME = [
  "$arch_dir$ = false| false| $fs_root$| database\\",
  "$game_data$ = true| true| $fs_root$| gamedata\\",
  "",
].join("\n");

/**
 * A whole gamedata through the tree-level commands: an installation, one file of it only in an archive, two that
 * rawdata holds as directories and a model it holds as an object, decompiled into rawdata, compiled back and compared
 * with the installation. Then the same tree after both sides changed: an edit a second decompile must not lose, an SDK
 * source no rule compiles, and a source gone from the rawdata.
 */
describe("gamedata round trip", () => {
  const box = new Sandbox(__filename);

  let decompile: CliResult;
  let compile: CliResult;
  let compare: CliResult;
  let again: CliResult;

  const report = (name: string): unknown => envelopeAt(box.at(`${name}.json`)).result;
  const run = (name: string, command: string, args: Array<string>, expectExit: number = 0): CliResult =>
    box.run(`xray-gamedata ${command}`, [...args, "--report", box.at(`${name}.json`)], { expectExit });

  beforeAll(() => {
    box.write("stage/configs/archived.ltx", "[archived]\n");
    box.write("stage/configs/system.ltx", "[archived-system]\n");
    box.write("install/gamedata/Configs/System.ltx", "[system]\n");
    box.write("install/gamedata/levels/l01/level", "geometry");
    box.write("install/gamedata/levels/mp_pool/level", "a multiplayer level");
    box.write("install/fsgame.ltx", FSGAME);
    fs.mkdirSync(box.at("install/gamedata/meshes/hud"), { recursive: true });
    fs.mkdirSync(box.at("install/gamedata/spawns"), { recursive: true });
    fs.copyFileSync(gamedata("meshes/ogf/dev_bolt_hud.ogf"), box.at("install/gamedata/meshes/hud/bolt.ogf"));
    fs.copyFileSync(gamedata("particles.xr"), box.at("install/gamedata/particles.xr"));
    fs.copyFileSync(gamedata("spawns/all.spawn"), box.at("install/gamedata/spawns/all.spawn"));
    box.run("archive pack", [box.at("stage"), "--dest", box.at("install/database"), "--name", "gamedata", "--silent"]);

    decompile = run("decompile", "decompile", [
      box.at("install"),
      "--dest",
      box.at("rawdata"),
      "--exclude",
      "levels/mp_*",
    ]);
    compile = run("compile", "compile", [box.at("rawdata"), "--dest", box.at("gamedata")]);
    compare = run("compare", "compare", [
      box.at("gamedata"),
      "--reference",
      box.at("install"),
      "--exclude",
      "levels/mp_*",
    ]);
    again = run("again", "compile", [box.at("rawdata"), "--dest", box.at("gamedata")]);

    box.write("rawdata/configs/system.ltx", "[edited]\n");
    box.write("rawdata/maps/l01.level", "an SDK source");
    box.write("rawdata/spawns/all.spawn/notes.txt", "to do");
    fs.rmSync(box.at("rawdata/particles.xr/header.ltx"));
    fs.rmSync(box.at("rawdata/levels"), { recursive: true });
    box.write("install/gamedata/Configs/System.ltx", "[updated]\n");

    run("refused", "decompile", [box.at("install"), "--dest", box.at("rawdata")], 3);
    run("findings", "compile", [box.at("rawdata"), "--dest", box.at("gamedata")], 3);
    run("different", "compare", [box.at("gamedata"), "--reference", box.at("install")], 3);
    run("forced", "decompile", [box.at("install"), "--dest", box.at("rawdata"), "--force", "configs/system.ltx"]);
  });

  it("should compile back every file the installation gives, archived ones too", () => {
    expect(decompile.exitCode).toBe(0);
    expect(compile.exitCode).toBe(0);
    expect(report("decompile")).toMatchObject({
      rules: { kept: { written: 3 }, model: { written: 2 }, particles: { written: 3 }, spawn: { written: 12 } },
      excluded: 1,
      // No scene gives back a level that does not read.
      unconverted: [{ path: "levels\\l01\\level" }],
      refused: [],
    });
    expect(report("compile")).toMatchObject({
      rules: { kept: { written: 3 }, model: { written: 1 }, particles: { written: 1 }, spawn: { written: 1 } },
      refused: [],
      orphans: [],
    });
    expect(compare.exitCode).toBe(0);
    expect(report("compare")).toMatchObject({ identical: 5, equivalent: 1, different: [], missing: [], extra: [] });
    expect(fs.readFileSync(box.at("gamedata/configs/archived.ltx"), "utf8")).toBe("[archived]\n");
  });

  it("should hold a packed file as the folder its own command unpacks", () => {
    for (const [file, command] of [
      ["particles.xr", "xray-particle unpack"],
      ["spawns/all.spawn", "xray-spawn unpack"],
    ] as const) {
      const unpacked: string = box.at(`unpacked/${file}`);

      box.run(command, [gamedata(file), "--dest", unpacked, "--silent"]);

      // The library's header is gone from the rawdata by now, as the findings need it.
      for (const name of fs.readdirSync(unpacked).filter((name) => name !== "header.ltx")) {
        expect(box.sha(`rawdata/${file}/${name}`)).toBe(box.sha(`unpacked/${file}/${name}`));
      }
    }
  });

  it("should hold a model as the object its own command decompiles, and compile it as that command does", () => {
    const object: string = box.at("unpacked/bolt.object");
    const model: string = box.at("unpacked/bolt.ogf");

    box.run("xray-object decompile", [gamedata("meshes/ogf/dev_bolt_hud.ogf"), "--dest", object, "--silent"]);
    box.run("xray-object compile", [object, "--dest", model, "--silent"]);

    expect(box.sha("rawdata/objects/hud/bolt.object")).toBe(box.sha("unpacked/bolt.object"));
    expect(box.sha("rawdata/objects/hud/bolt.object.xrf.json")).toBe(box.sha("unpacked/bolt.object.xrf.json"));
    expect(box.sha("gamedata/meshes/hud/bolt.ogf")).toBe(box.sha("unpacked/bolt.ogf"));
  });

  it("should write nothing when nothing changed", () => {
    expect(again.exitCode).toBe(0);
    expect(report("again")).toMatchObject({
      rules: {
        kept: { written: 0, unchanged: 3 },
        model: { written: 0, unchanged: 1 },
        particles: { written: 0, unchanged: 1 },
        spawn: { written: 0, unchanged: 1 },
      },
    });
  });

  it("should refuse to lose an edit until told to", () => {
    expect(report("refused")).toMatchObject({
      excluded: 1,
      edited: ["levels\\l01\\level", "particles.xr\\header.ltx"],
      refused: [{ path: "configs\\system.ltx" }],
    });
    expect(report("forced")).toMatchObject({ rules: { kept: { written: 1 } }, refused: [] });
    expect(fs.readFileSync(box.at("rawdata/configs/system.ltx"), "utf8")).toBe("[updated]\n");
  });

  it("should name what no rule takes and what no source gives", () => {
    expect(report("findings")).toMatchObject({
      rules: { kept: { written: 1 }, spawn: { unchanged: 1 } },
      refused: [{ path: "maps\\l01.level" }, { path: "particles.xr" }, { path: "spawns\\all.spawn\\notes.txt" }],
      orphans: ["levels\\l01\\level"],
    });
    expect(report("different")).toMatchObject({
      identical: 4,
      equivalent: 1,
      different: [{ path: "configs\\system.ltx" }],
      missing: ["levels\\mp_pool\\level"],
    });
  });

  it("should record what each file was built from", () => {
    const record = JSON.parse(fs.readFileSync(box.at("gamedata/build.xrf.json"), "utf8"));
    const unit = record.units["kept:configs/archived.ltx"];
    const archived = { path: "configs/archived.ltx", digest: expect.stringMatching(/^[0-9a-f]{32}$/) };

    expect(unit).toEqual({ version: 1, reads: [archived], writes: [archived] });
    expect(unit.writes[0].digest).toBe(unit.reads[0].digest);
  });

  it("should print what it did", () => {
    expect([decompile, compile, compare, again].map((result) => result.stdout)).toMatchSnapshot();
  });

  it("should write the expected files", () => {
    expect(
      box.manifest({
        // The records name the version of the tool, which every build changes.
        normalized: [
          "rawdata/rawdata.xrf.json",
          "gamedata/build.xrf.json",
          ...["decompile", "compile", "compare", "again", "refused", "findings", "different", "forced"].map(
            (name) => `${name}.json`
          ),
        ],
      })
    ).toMatchSnapshot();
  });
});
