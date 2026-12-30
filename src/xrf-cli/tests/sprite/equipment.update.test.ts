import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const SYSTEM_LTX = gamedata("configs/system.ltx");
const SHEET = gamedata("textures/ui/ui_test_sheet.dds");

describe("equipment sprite packed over a sheet", () => {
  const box = new Sandbox(__filename);

  let packed: CliResult;

  beforeAll(() => {
    const sheet = box.copyIn(SHEET, "sheet.dds");

    box.run("sprite unpack-equipment", ["--system-ltx", SYSTEM_LTX, SHEET, "--dest", box.at("icons")]);
    packed = box.run("sprite pack-equipment", ["--system-ltx", SYSTEM_LTX, box.at("icons"), "--dest", sheet]);
  });

  it("should draw the icons over it", () => {
    expect(packed).toMatchSnapshot();
  });

  it("should keep its size and what no icon covers", () => {
    expect(box.run("dds info", [box.at("sheet.dds")])).toMatchSnapshot();
    expect(box.manifest()).toMatchSnapshot();
  });
});
