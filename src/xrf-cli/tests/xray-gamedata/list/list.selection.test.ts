import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("xray-gamedata list selection", () => {
  const box = new Sandbox(__filename);

  let prefixed: CliResult;

  beforeAll(() => {
    prefixed = box.run("xray-gamedata list", [gamedata(), "--prefix", "meshes"]);
    box.run("xray-gamedata list", [gamedata(), "--prefix", "meshes", "--silent", "--report", box.at("meshes.json")]);
  });

  it("should limit a listing to one subtree", () => {
    expect(prefixed).toMatchSnapshot();
  });

  it("should report only the subtree a prefix names", () => {
    expect(box.json("meshes.json")).toMatchSnapshot();
  });

  it("should write only its report", () => {
    expect(box.manifest({ normalized: ["meshes.json"] })).toMatchSnapshot();
  });
});
