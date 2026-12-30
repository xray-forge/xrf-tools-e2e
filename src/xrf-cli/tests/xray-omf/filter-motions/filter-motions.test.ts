import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

// Three motions: idle, svd_shoot, svd_reload.
const SOURCE = gamedata("meshes/omf/wpn_svd_hud_animation.omf");

describe("xray-omf filter-motions", () => {
  const box = new Sandbox(__filename);

  let keptOne: CliResult;
  let keptPrefix: CliResult;
  let keptSeveral: CliResult;
  let dryRun: CliResult;
  let info: CliResult;

  beforeAll(() => {
    keptOne = box.run("xray-omf filter-motions", [
      SOURCE,
      "--dest",
      box.at("kept-idle.omf"),
      "--keep",
      "idle",
      "--report",
      box.at("filter.json"),
    ]);
    keptPrefix = box.run("xray-omf filter-motions", [
      SOURCE,
      "--dest",
      box.at("kept-svd.omf"),
      "--keep-prefix",
      "svd_",
    ]);
    dryRun = box.run("xray-omf filter-motions", [
      SOURCE,
      "--dest",
      box.at("never-written.omf"),
      "--keep",
      "idle",
      "--dry-run",
      "--report",
      box.at("filter-dry.json"),
    ]);

    // --keep takes one name per flag and is repeated to keep more than one motion by name.
    keptSeveral = box.run("xray-omf filter-motions", [
      SOURCE,
      "--dest",
      box.at("kept-two.omf"),
      "--keep",
      "idle",
      "--keep",
      "svd_shoot",
    ]);

    info = box.run("xray-omf info", [box.at("kept-svd.omf")]);
  });

  it("should keep a named motion", () => {
    expect(keptOne).toMatchSnapshot();
  });

  it("should report which motions a filter kept", () => {
    expect(box.json("filter.json")).toMatchSnapshot();
  });

  it("should keep motions by prefix", () => {
    expect(keptPrefix).toMatchSnapshot();
  });

  it("should read back only the kept motions", () => {
    expect(info).toMatchSnapshot();
  });

  it("should keep several named motions at once", () => {
    expect(keptSeveral).toMatchSnapshot();
  });

  it("should read back every kept motion", () => {
    expect(box.run("xray-omf info", [box.at("kept-two.omf")])).toMatchSnapshot();
  });

  it("should report a dry run without writing", () => {
    expect(dryRun).toMatchSnapshot();
  });

  it("should report a filter dry run as one that wrote nothing", () => {
    expect(box.json("filter-dry.json")).toMatchSnapshot();
  });

  // The manifest is what proves the dry run wrote nothing: its destination never appears in it.
  it("should write the expected files", () => {
    expect(box.manifest({ normalized: ["filter.json", "filter-dry.json"] })).toMatchSnapshot();
  });
});
