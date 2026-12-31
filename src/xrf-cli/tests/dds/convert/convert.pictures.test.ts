import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

// 256x64 DXT5, cut into the pictures below.
const SHEET = gamedata("textures/ui/ui_test_sheet.dds");

describe("dds convert pictures", () => {
  const box = new Sandbox(__filename);

  let converted: CliResult;
  let cut: CliResult;
  let uncompressed: CliResult;
  let itself: CliResult;
  let unforced: CliResult;
  let forced: CliResult;
  let unknown: CliResult;
  let existingBefore: string;
  let existingAfterRefusal: string;

  const crop = (name: string, width: string, height: string): CliResult =>
    box.run("dds crop", [SHEET, "--dest", box.at(name), "--x", "0", "--y", "0", "--width", width, "--height", height]);

  const convert = (from: string, to: string, options: Array<string>, expectExit: number = 0): CliResult =>
    box.run("dds convert", [box.at(from), "--dest", box.at(to), "--quality", "fast", ...options], { expectExit });

  beforeAll(() => {
    crop("whole.png", "64", "32");
    crop("cut.png", "62", "33");
    box.copyIn(SHEET, "sheet.webp");

    converted = convert("whole.png", "whole.dds", ["--format", "bc3", "--report", box.at("whole.json")]);
    cut = convert("cut.png", "cut.dds", ["--format", "bc3", "--report", box.at("cut.json")]);

    uncompressed = convert("cut.png", "uncompressed.dds", ["--format", "rgba8"]);
    itself = convert("cut.png", "cut.png", ["--format", "bc3", "--force"], 1);

    existingBefore = box.sha("whole.dds");
    unforced = convert("whole.png", "WHOLE.dds", ["--format", "bc1"], 1);
    existingAfterRefusal = box.sha("whole.dds");
    forced = convert("whole.png", "whole.dds", ["--format", "bc1", "--force"]);

    unknown = convert("sheet.webp", "unknown.dds", ["--format", "bc1"], 1);
  });

  it("should convert a PNG", () => {
    expect(converted).toMatchSnapshot();
    expect(box.json("whole.json")).toMatchObject({ result: { height: 32, mipmapLevels: 7, width: 64 } });
  });

  it("should warn of a side that ends inside a block and keep the size", () => {
    expect(cut).toMatchSnapshot();
    expect(box.json("cut.json")).toMatchObject({ result: { height: 33, width: 62 } });
  });

  it("should not warn of any size in a format without blocks", () => {
    expect([...uncompressed.stdout, ...uncompressed.stderr].join("\n")).not.toContain("blocks");
  });

  it("should refuse to write over the picture itself", () => {
    expect(itself).toMatchSnapshot();
  });

  it("should replace an existing file only when forced", () => {
    expect(unforced.stderr.join("\n")).toContain("already holds what this run writes (whole.dds)");
    expect(existingAfterRefusal).toBe(existingBefore);
    expect(forced.exitCode).toBe(0);
    expect(box.sha("whole.dds")).not.toBe(existingBefore);
  });

  it("should refuse an extension that names no picture", () => {
    expect(unknown).toMatchSnapshot();
  });

  it("should write the expected files", () => {
    expect(box.manifest({ normalized: ["whole.json", "cut.json"] })).toMatchSnapshot();
  });
});
