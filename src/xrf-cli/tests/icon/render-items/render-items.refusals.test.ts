import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

// Refused before a GPU is asked for, so a machine without one records the same.
describe("icon render-items refusals", () => {
  const box = new Sandbox(__filename);

  let section: CliResult;
  let category: CliResult;

  beforeAll(() => {
    section = box.run("icon render-items", [gamedata(), "-d", box.at("icons"), "--section", "wpn_unknown"], {
      expectExit: 1,
    });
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

  it("should write nothing", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
