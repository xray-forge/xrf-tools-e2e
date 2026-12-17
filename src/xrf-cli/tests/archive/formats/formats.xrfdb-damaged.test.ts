import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/** Sections enough for an LZ4 payload of a few blocks, which fills nearly all of its volume. */
const SECTIONS = 20_000;

describe("archive xrfdb damaged compressed entry", () => {
  const box = new Sandbox(__filename);

  let listed: CliResult;
  let damaged: CliResult;

  beforeAll(() => {
    const lines: Array<string> = [];

    for (let index = 0; index < SECTIONS; index += 1) {
      lines.push(`[section_${index}]`, `key_${index} = value_${index}`);
    }

    box.write("source/configs/system.ltx", `${lines.join("\n")}\n`);
    box.run("archive pack", [box.at("source"), "--dest", box.at("packed"), "--name", "mod", "--xrfdb", "--silent"]);
    listed = box.run("archive list", [box.at("packed"), "--files", "--silent", "--report", box.at("list.json")]);

    // The header leads and the file list trails, both a few dozen bytes: the middle byte is the entry's LZ4 data.
    const volume: Buffer = fs.readFileSync(box.at("packed/mod.xrfdb"));
    const middle: number = volume.length >> 1;

    volume.writeUInt8(volume.readUInt8(middle) ^ 0xff, middle);
    fs.mkdirSync(box.at("damaged"));
    fs.writeFileSync(box.at("damaged/mod.xrfdb"), volume);

    damaged = box.run("archive verify", [box.at("damaged"), "--silent", "--report", box.at("damaged.json")], {
      expectExit: 3,
    });
  });

  it("should store the entry compressed", () => {
    expect(listed.exitCode).toBe(0);
    expect(box.json("list.json")).toMatchObject({
      result: { entries: [{ coding: "lz4", name: "configs\\system.ltx" }] },
    });
  });

  it("should find the compressed entry whose bytes changed", () => {
    expect(damaged.exitCode).toBe(3);
    expect(box.json("damaged.json")).toMatchObject({
      result: {
        checks: [expect.objectContaining({ findings: [expect.objectContaining({ subject: "configs\\system.ltx" })] })],
        status: "failed",
      },
    });
  });

  it("should write the expected files", () => {
    expect(box.manifest({ normalized: ["damaged.json", "list.json"] })).toMatchSnapshot();
  });
});
