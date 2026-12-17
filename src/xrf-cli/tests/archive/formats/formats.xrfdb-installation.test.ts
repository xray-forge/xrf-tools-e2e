import { beforeAll, describe, expect, it } from "@jest/globals";

import { envelopeAt } from "#/xrf-cli/test/envelope";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const FSGAME = [
  "$arch_dir$ = false| false| $fs_root$| database\\",
  "$game_data$ = true| true| $fs_root$| gamedata\\",
  "",
].join("\n");

/** The same configs installed three ways: loose, and packed into each archive format. */
const INSTALLATIONS = ["loose", "db", "xrfdb"];

/**
 * A command reading gamedata through an installation, answering the same from each kind of source.
 *
 * @remarks
 * `ltx inspect` follows an include and an inheritance across two files, so it reads both payloads rather than only the
 * file list.
 */
describe("archive xrfdb installation", () => {
  const box = new Sandbox(__filename);

  const inspected: Record<string, CliResult> = {};

  beforeAll(() => {
    // The comment makes the file worth compressing, so it is read through LZ4.
    box.write(
      "stage/configs/system.ltx",
      `#include "items\\*.ltx"\n\n${"; A line repeated.\n".repeat(64)}\n[base]\ncost = 10\nweight = 1.5\n`
    );
    box.write("stage/configs/items/weapons.ltx", "[wpn_child]:base\ncost = 25\n");

    for (const name of INSTALLATIONS) {
      box.write(`${name}/fsgame.ltx`, FSGAME);
    }

    box.copyIn(box.at("stage/configs"), "loose/gamedata/configs");
    box.run("archive pack", [box.at("stage"), "--dest", box.at("db/database"), "--name", "gamedata", "--silent"]);
    box.run("archive pack", [
      box.at("stage"),
      "--dest",
      box.at("xrfdb/database"),
      "--name",
      "gamedata",
      "--xrfdb",
      "--silent",
    ]);
    box.run("archive list", [box.at("xrfdb/database"), "--files", "--silent", "--report", box.at("list.json")]);

    for (const name of INSTALLATIONS) {
      inspected[name] = box.run("ltx inspect", [
        box.at(name),
        "--section",
        "wpn_child",
        "--silent",
        "--report",
        box.at(`${name}.json`),
      ]);
    }
  });

  it("should compress the file holding the include", () => {
    const { result } = box.json("list.json") as { result: { entries: Array<{ coding: string; name: string }> } };

    expect(result.entries.map((entry) => [entry.name, entry.coding])).toEqual([
      ["configs\\items\\weapons.ltx", "raw"],
      ["configs\\system.ltx", "lz4"],
    ]);
  });

  it("should resolve a section from xrfdb volumes as from loose files and db volumes", () => {
    for (const name of INSTALLATIONS) {
      expect(inspected[name]?.exitCode).toBe(0);
    }

    expect(envelopeAt(box.at("xrfdb.json")).result).toEqual(envelopeAt(box.at("loose.json")).result);
    expect(envelopeAt(box.at("xrfdb.json")).result).toEqual(envelopeAt(box.at("db.json")).result);
    expect(box.json("xrfdb.json")).toMatchSnapshot();
  });

  it("should write the expected files", () => {
    expect(
      box.manifest({ normalized: ["list.json", ...INSTALLATIONS.map((name) => `${name}.json`)] })
    ).toMatchSnapshot();
  });
});
