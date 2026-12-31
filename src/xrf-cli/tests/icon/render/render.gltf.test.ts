import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

// Refused once the model is read and before a GPU is asked for, so a machine without one records the same.
describe("icon render of a glTF model", () => {
  const box = new Sandbox(__filename);

  let bone: CliResult;
  let broken: CliResult;

  beforeAll(() => {
    const options: Array<string> = ["-d", box.at("icon.png"), "--columns", "2", "--rows", "1"];

    box.run("model import-xray", [gamedata("meshes/ogf/wpn_pm_lod.ogf"), "--dest", box.at("models")]);
    bone = box.run(
      "icon render",
      [box.at("models/models/ogf/wpn_pm_lod.glb"), ...options, "--hide-bone", "wpn_scope"],
      { expectExit: 1 }
    );

    fs.writeFileSync(box.at("broken.glb"), "broken");
    broken = box.run("icon render", [box.at("broken.glb"), ...options], { expectExit: 1 });
  });

  it("should read the model and refuse to hide a bone it lacks", () => {
    expect(bone).toMatchSnapshot();
  });

  it("should refuse a file that is no glTF", () => {
    expect(broken).toMatchSnapshot();
  });
});
