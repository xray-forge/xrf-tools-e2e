import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

const MODEL = gamedata("meshes/ogf/notes_paper_1.ogf");

// Refused before a GPU is asked for, so a machine without one records the same.
describe("icon render refusals", () => {
  const box = new Sandbox(__filename);

  let extension: CliResult;
  let view: CliResult;
  let density: CliResult;
  let bone: CliResult;

  beforeAll(() => {
    const size: Array<string> = ["--columns", "2", "--rows", "1"];

    extension = box.run("icon render", [MODEL, "-d", box.at("icon.jpg"), ...size], { expectExit: 1 });
    view = box.run("icon render", [MODEL, "-d", box.at("icon.png"), ...size, "--fov", "500"], { expectExit: 2 });
    density = box.run("icon render", [MODEL, "-d", box.at("icon.png"), ...size, "--density", "0"], { expectExit: 2 });
    bone = box.run("icon render", [MODEL, "-d", box.at("icon.png"), ...size, "--hide-bone", "wpn_scope"], {
      expectExit: 1,
    });
  });

  it("should refuse a picture format it does not write", () => {
    expect(extension).toMatchSnapshot();
  });

  it("should refuse a view outside its bounds", () => {
    expect(view).toMatchSnapshot();
  });

  it("should refuse a density outside its bounds", () => {
    expect(density).toMatchSnapshot();
  });

  it("should refuse to hide a bone the model lacks", () => {
    expect(bone).toMatchSnapshot();
  });

  it("should write nothing", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
