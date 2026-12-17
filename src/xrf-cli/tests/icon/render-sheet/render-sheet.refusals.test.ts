import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

// Refused before a GPU is asked for, so a machine without one records the same.
describe("icon render-sheet refusals", () => {
  const box = new Sandbox(__filename);

  let format: CliResult;
  let existing: CliResult;
  let section: CliResult;

  beforeAll(() => {
    box.write("held/ui_icon_equipment.dds", "a sheet somebody has");

    format = box.run("icon render-sheet", [gamedata(), "-d", box.at("sheet.tga")], { expectExit: 1 });
    existing = box.run("icon render-sheet", [gamedata(), "-d", box.at("held/ui_icon_equipment.dds")], {
      expectExit: 1,
    });
    section = box.run("icon render-sheet", [gamedata(), "-d", box.at("sheet.dds"), "--section", "wpn_unknown"], {
      expectExit: 1,
    });
  });

  it("should refuse a file that is neither a texture nor a picture", () => {
    expect(format).toMatchSnapshot();
  });

  it("should refuse to replace a sheet without being told to", () => {
    expect(existing).toMatchSnapshot();
  });

  it("should refuse a section the configs do not declare", () => {
    expect(section).toMatchSnapshot();
  });

  it("should write nothing", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
