import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("model info", () => {
  const box = new Sandbox(__filename);

  let model: CliResult;
  let moved: CliResult;
  let broken: CliResult;

  beforeAll(() => {
    const file: string = box.at("models/models/ogf/wpn_pm_lod.glb");

    box.run("model import-xray", [gamedata("meshes/ogf/wpn_pm_lod.ogf"), "--dest", box.at("models")]);
    model = box.run("model info", [file, "--report", box.at("model.json")]);

    fs.copyFileSync(file, box.at("elsewhere.glb"));
    moved = box.run("model info", [box.at("elsewhere.glb")]);

    fs.writeFileSync(box.at("broken.glb"), "broken");
    broken = box.run("model info", [box.at("broken.glb")], { expectExit: 1 });
  });

  it("should print what is in a model", () => {
    expect(model).toMatchSnapshot();
    expect(box.json("model.json")).toMatchSnapshot();
  });

  it("should print the same for a copy, as Git compares copies of its own", () => {
    expect(moved.stdout).toEqual(model.stdout);
  });

  it("should refuse a file that is no model", () => {
    expect(broken).toMatchSnapshot();
  });
});
