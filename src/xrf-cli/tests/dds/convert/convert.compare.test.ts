import { beforeAll, describe, expect, it } from "@jest/globals";

import { BC7_QUALITY_MATCHERS, expectBc7Quality, type IEncodedQuality } from "#/xrf-cli/test/bc7";
import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const SHEET = gamedata("textures/ui/ui_test_sheet.dds");

describe("dds convert comparison", () => {
  const box = new Sandbox(__filename);

  let compared: CliResult;

  beforeAll(() => {
    compared = box.run("dds convert", [
      SHEET,
      "--dest",
      box.at("compared.dds"),
      "--format",
      "bc3",
      "--quality",
      "fast",
      "--compare",
      "--report",
      box.at("compared.json"),
    ]);
  });

  it("should convert while weighing the alternatives", () => {
    expect(compared).toMatchSnapshot();
  });

  // BC7, weighed last, depends on the SIMD kernel the CPU runs: its error is recorded by type and checked
  // against the quality every machine reaches.
  it("should report every candidate against the same levels", () => {
    const report = box.json("compared.json") as {
      result: { candidates: [IEncodedQuality, IEncodedQuality, IEncodedQuality, IEncodedQuality] };
    };

    expect(report).toMatchSnapshot({ result: { candidates: [{}, {}, {}, BC7_QUALITY_MATCHERS] } });
    expectBc7Quality(report.result.candidates[3]);
  });

  // Four alternatives, and the written one is not among them: a format reported twice would make a
  // comparison table read as if one candidate were two.
  it("should weigh the four formats it did not write", () => {
    const { candidates } = (box.json("compared.json") as { result: { candidates: Array<{ format: string }> } }).result;

    expect(candidates).toHaveLength(4);
    expect(candidates.map((it) => it.format)).not.toContain("BC3 (DXT5)");
  });

  it("should write the expected files", () => {
    expect(box.manifest({ varying: ["compared.json"] })).toMatchSnapshot();
  });
});
