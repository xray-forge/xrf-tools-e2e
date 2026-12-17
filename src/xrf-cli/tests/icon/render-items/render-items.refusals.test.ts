import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

// Refused before a GPU is asked for, so a machine without one records the same.
describe("icon render-items refusals", () => {
  const box = new Sandbox(__filename);

  let section: CliResult;
  let category: CliResult;
  let render: CliResult;

  beforeAll(() => {
    box.write(
      "configured/configs/system.ltx",
      [
        "[medkit]",
        "class = II_MEDKI",
        "visual = dynamics\\devices\\dev_aptechka\\dev_aptechka_low",
        "inv_grid_x = 0",
        "inv_grid_y = 0",
        "inv_grid_width = 1",
        "inv_grid_height = 1",
        "inv_icon_render = icon_medkit",
        "",
        "[icon_medkit]",
        "yaw = 270",
        "",
      ].join("\n")
    );

    section = box.run("icon render-items", [gamedata(), "-d", box.at("icons"), "--section", "wpn_unknown"], {
      expectExit: 1,
    });
    render = box.run(
      "icon render-items",
      [box.at("configured"), "-d", box.at("icons"), "--section", "medkit", "--use-config"],
      { expectExit: 1 }
    );
    category = box.run("icon render-items", [gamedata(), "-d", box.at("icons"), "--category", "unknown"], {
      expectExit: 2,
    });
  });

  it("should refuse a section the configs do not declare", () => {
    expect(section).toMatchSnapshot();
  });

  it("should refuse a category it does not know", () => {
    expect(category).toMatchSnapshot();
  });

  it("should refuse a render section holding a value past its bounds", () => {
    expect(render).toMatchSnapshot();
  });

  it("should write nothing", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
