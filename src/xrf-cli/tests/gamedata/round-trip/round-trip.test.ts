import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { envelopeAt } from "#/xrf-cli/test/envelope";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const FSGAME = [
  "$arch_dir$ = false| false| $fs_root$| database\\",
  "$game_data$ = true| true| $fs_root$| gamedata\\",
  "",
].join("\n");

/**
 * A whole gamedata through the tree-level commands: an installation, one file of it only in an archive, decompiled into
 * rawdata, compiled back and compared with the installation. Then the same tree after both sides changed: an edit a
 * second decompile must not lose, an SDK source no rule compiles, and a source gone from the rawdata.
 */
describe("gamedata round trip", () => {
  const box = new Sandbox(__filename);

  let decompile: CliResult;
  let compile: CliResult;
  let compare: CliResult;
  let again: CliResult;

  const report = (name: string): unknown => envelopeAt(box.at(`${name}.json`)).result;
  const run = (name: string, command: string, args: Array<string>, expectExit: number = 0): CliResult =>
    box.run(`gamedata ${command}`, [...args, "--report", box.at(`${name}.json`)], { expectExit });

  beforeAll(() => {
    box.write("stage/configs/archived.ltx", "[archived]\n");
    box.write("stage/configs/system.ltx", "[archived-system]\n");
    box.write("install/gamedata/Configs/System.ltx", "[system]\n");
    box.write("install/gamedata/levels/l01/level", "geometry");
    box.write("install/gamedata/levels/mp_pool/level", "a multiplayer level");
    box.write("install/fsgame.ltx", FSGAME);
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
    box.write("rawdata/objects/crate.object", "an SDK source");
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
    expect(report("decompile")).toMatchObject({ written: 3, excluded: 1, refused: [] });
    expect(report("compile")).toMatchObject({ written: 3, refused: [], orphans: [] });
    expect(compare.exitCode).toBe(0);
    expect(report("compare")).toMatchObject({ identical: 3, different: [], missing: [], extra: [] });
    expect(fs.readFileSync(box.at("gamedata/configs/archived.ltx"), "utf8")).toBe("[archived]\n");
  });

  it("should write nothing when nothing changed", () => {
    expect(again.exitCode).toBe(0);
    expect(report("again")).toMatchObject({ written: 0, unchanged: 3 });
  });

  it("should refuse to lose an edit until told to", () => {
    expect(report("refused")).toMatchObject({
      excluded: 1,
      edited: ["levels\\l01\\level"],
      refused: [{ path: "configs\\system.ltx" }],
    });
    expect(report("forced")).toMatchObject({ written: 1, refused: [] });
    expect(fs.readFileSync(box.at("rawdata/configs/system.ltx"), "utf8")).toBe("[updated]\n");
  });

  it("should name what no rule takes and what no source gives", () => {
    expect(report("findings")).toMatchObject({
      written: 1,
      refused: [{ path: "objects\\crate.object" }],
      orphans: ["levels\\l01\\level"],
    });
    expect(report("different")).toMatchObject({
      identical: 2,
      different: [{ path: "configs\\system.ltx" }],
      missing: ["levels\\mp_pool\\level"],
    });
  });

  it("should record what each file was built from", () => {
    const record = JSON.parse(fs.readFileSync(box.at("gamedata/build.xrf.json"), "utf8"));
    const archived = { path: "configs/archived.ltx", sha256: box.sha("gamedata/configs/archived.ltx") };

    expect(record.units["kept:configs/archived.ltx"]).toEqual({ version: 1, reads: [archived], writes: [archived] });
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
