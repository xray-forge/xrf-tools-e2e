import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("archive volumes of two formats", () => {
  const box = new Sandbox(__filename);

  let opened: CliResult;
  let packed: CliResult;
  let compared: CliResult;

  beforeAll(() => {
    box.write("source/configs/system.ltx", "[section]\nkey = value\n");

    box.run("archive pack", [box.at("source"), "--dest", box.at("db"), "--name", "mod"]);
    box.run("archive pack", [box.at("source"), "--dest", box.at("xrfdb"), "--name", "mod", "--xrfdb"]);
    box.copyIn(box.at("db/mod.db"), "mixed/mod.db");
    box.copyIn(box.at("xrfdb/mod.xrfdb"), "mixed/mod.xrfdb");

    opened = box.run("archive list", [box.at("mixed")], { expectExit: 1 });
    packed = box.run(
      "archive pack",
      [box.at("source"), "--dest", box.at("db"), "--name", "mod", "--xrfdb", "--force"],
      {
        expectExit: 1,
      }
    );
    compared = box.run("archive pack-patch", [
      box.at("db"),
      "--target",
      box.at("xrfdb"),
      "--dest",
      box.at("patch"),
      "--dry-run",
      "--silent",
      "--report",
      box.at("compare.json"),
    ]);
  });

  it("should refuse to open a directory holding both", () => {
    expect(opened).toMatchSnapshot();
  });

  it("should refuse to pack beside the other format, forced or not", () => {
    expect(packed).toMatchSnapshot();
  });

  it("should compare a set of one against a set of the other without reading a payload", () => {
    expect(compared.exitCode).toBe(0);
    expect(box.json("compare.json")).toMatchObject({
      result: { added: [], modified: [], payloadsRead: 0, unchanged: 1 },
    });
  });

  it("should write the expected files", () => {
    expect(box.manifest({ normalized: ["compare.json"] })).toMatchSnapshot();
  });
});
