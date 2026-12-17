import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, sha, type CliResult } from "#/xrf-cli/test/sandbox";

const FILES = ["configs/system.ltx", "textures/flat.dds", "sounds/short.ogg"];

describe("archive xrfdb volume", () => {
  const box = new Sandbox(__filename);

  let pack: CliResult;
  let list: CliResult;
  let info: CliResult;
  let verify: CliResult;
  let store: CliResult;
  let damaged: CliResult;

  beforeAll(() => {
    // A texture compresses here, which a `.db` volume would store: only the size decides.
    box.write("source/configs/system.ltx", "[section]\nkey = value\n".repeat(64));
    box.write("source/textures/flat.dds", "D".repeat(100_000));
    box.write("source/sounds/short.ogg", "OggS");

    pack = box.run("archive pack", [box.at("source"), "--dest", box.at("packed"), "--name", "mod", "--xrfdb"]);
    store = box.run("archive pack", [
      box.at("source"),
      "--dest",
      box.at("stored"),
      "--name",
      "mod",
      "--xrfdb",
      "--store",
    ]);
    list = box.run("archive list", [box.at("packed"), "--files", "--silent", "--report", box.at("list.json")]);
    info = box.run("archive info", [box.at("packed"), "--verbose"]);
    verify = box.run("archive verify", [box.at("packed"), "--silent", "--report", box.at("verify.json")]);

    // The raw entry's one copy of its bytes, changed where it lies.
    const volume: Buffer = fs.readFileSync(box.at("packed/mod.xrfdb"));

    volume.write("oggS", volume.indexOf("OggS"), "latin1");
    fs.mkdirSync(box.at("damaged"));
    fs.writeFileSync(box.at("damaged/mod.xrfdb"), volume);
    damaged = box.run("archive verify", [box.at("damaged"), "--silent", "--report", box.at("damaged.json")], {
      expectExit: 3,
    });

    box.run("archive unpack", [box.at("packed/mod.xrfdb"), "--dest", box.at("unpacked")]);
  });

  it("should name the volume after its format", () => {
    expect(pack).toMatchSnapshot();
    expect(store).toMatchSnapshot();
  });

  it("should report how each entry is stored", () => {
    const { result } = box.json("list.json") as { result: { entries: Array<{ coding: string; name: string }> } };

    expect(list.exitCode).toBe(0);
    expect(result.entries.map((entry) => [entry.name, entry.coding])).toEqual([
      ["configs\\system.ltx", "lz4"],
      ["sounds\\short.ogg", "raw"],
      ["textures\\flat.dds", "lz4"],
    ]);
  });

  it("should report the format of the set", () => {
    expect(info).toMatchSnapshot();
  });

  it("should verify every entry, the raw one included", () => {
    expect(verify.exitCode).toBe(0);
    expect(box.json("verify.json")).toMatchObject({ result: { checked: 3, status: "passed" } });
  });

  it("should find a raw entry whose bytes changed", () => {
    expect(damaged.exitCode).toBe(3);
    expect(box.json("damaged.json")).toMatchObject({
      result: {
        checks: [expect.objectContaining({ findings: [expect.objectContaining({ subject: "sounds\\short.ogg" })] })],
        status: "failed",
      },
    });
  });

  it("should restore every file byte for byte", () => {
    for (const name of FILES) {
      expect(box.sha(`unpacked/gamedata/${name}`)).toBe(sha(box.at(`source/${name}`)));
    }
  });

  it("should write the expected files", () => {
    expect(box.manifest({ normalized: ["damaged.json", "list.json", "verify.json"] })).toMatchSnapshot();
  });
});
