import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, sha, type CliResult } from "#/xrf-cli/test/sandbox";

const SYSTEM_LTX = gamedata("configs/system.ltx");
const SHEET = gamedata("textures/ui/ui_test_sheet.dds");

describe("equipment sprite packed over a sheet", () => {
  const box = new Sandbox(__filename);

  let unforced: CliResult;
  let untouched: string;
  let packed: CliResult;

  beforeAll(() => {
    const sheet = box.copyIn(SHEET, "sheet.dds");

    box.run("sprite unpack-equipment", ["--system-ltx", SYSTEM_LTX, SHEET, "--dest", box.at("icons")]);

    const pack = ["--system-ltx", SYSTEM_LTX, box.at("icons"), "--dest", sheet];

    unforced = box.run("sprite pack-equipment", pack, { expectExit: 1 });
    untouched = box.sha("sheet.dds");
    packed = box.run("sprite pack-equipment", [...pack, "--force"]);
  });

  it("should leave it alone unless forced", () => {
    expect(unforced.stderr.join("\n")).toContain("already holds what this run writes (sheet.dds)");
    expect(untouched).toBe(sha(SHEET));
  });

  it("should draw the icons over it", () => {
    expect(packed).toMatchSnapshot();
  });

  it("should keep its size and what no icon covers", () => {
    expect(box.run("dds info", [box.at("sheet.dds")])).toMatchSnapshot();
    expect(box.manifest()).toMatchSnapshot();
  });
});
