import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, sha, type CliResult } from "#/xrf-cli/test/sandbox";

describe("model link-textures", () => {
  const box = new Sandbox(__filename);

  let linked: CliResult;
  let before: string;

  beforeAll(() => {
    const model: string = box.at("models/models/ogf/wpn_pm_lod.glb");

    box.run("model import-xray", [gamedata("meshes/ogf/wpn_pm_lod.ogf"), "--dest", box.at("models")]);
    before = sha(model);
    linked = box.run("model link-textures", [box.at("models"), "--report", box.at("linked.json")]);
  });

  it("should leave a model without pictures as it is", () => {
    expect(linked).toMatchSnapshot();
    expect(box.json("linked.json")).toMatchSnapshot();
    expect(sha(box.at("models/models/ogf/wpn_pm_lod.glb"))).toBe(before);
  });
});
