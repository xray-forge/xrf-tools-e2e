import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("model import-xray", () => {
  const box = new Sandbox(__filename);

  let imported: CliResult;
  let refused: CliResult;
  let lost: CliResult;
  let twins: CliResult;

  beforeAll(() => {
    const model: string = gamedata("meshes/ogf/wpn_pm_lod.ogf");

    imported = box.run("model import-xray", [model, "--dest", box.at("models"), "--report", box.at("imported.json")]);
    refused = box.run("model import-xray", [model, "--dest", box.at("models")], { expectExit: 1 });
    box.run("model import-xray", [model, "--dest", box.at("texts"), "--format", "gltf"]);
    box.copyIn(model, "tree/meshes/first.ogf");
    box.copyIn(model, "tree/meshes/second.ogf");
    twins = box.run("model import-xray", [box.at("tree"), "--dest", box.at("twins")]);
    lost = box.run(
      "model import-xray",
      [gamedata("meshes/omf/wpn_svd_hud_animation.omf"), "--dest", box.at("clips"), "--report", box.at("lost.json")],
      { expectExit: 1 }
    );
  });

  it("should name the textures it did not find", () => {
    expect(imported).toMatchSnapshot();
    expect(box.json("imported.json")).toMatchSnapshot();
  });

  it("should write a binary glTF at the model's own place", () => {
    const model: Buffer = fs.readFileSync(box.at("models/meshes/ogf/wpn_pm_lod.glb"));

    expect(model.toString("latin1", 0, 4)).toBe("glTF");
    expect(model.readUInt32LE(8)).toBe(model.length);
  });

  it("should write a text with its arrays beside it when asked for gltf", () => {
    const { size } = fs.statSync(box.at("texts/meshes/ogf/wpn_pm_lod.bin"));

    expect(box.json("texts/meshes/ogf/wpn_pm_lod.gltf")).toMatchObject({
      buffers: [{ byteLength: size, uri: "wpn_pm_lod.bin" }],
    });
  });

  it("should write the model's definitions beside it", () => {
    expect(box.text("models/meshes/ogf/wpn_pm_lod.ltx")).toMatchSnapshot();
  });

  it("should write one file for two models of one shape", () => {
    expect(twins).toMatchSnapshot();
    expect(fs.existsSync(box.at("twins/meshes/first.glb"))).toBe(true);
    expect(fs.existsSync(box.at("twins/meshes/second.glb"))).toBe(false);
    expect(box.text("twins/meshes/second.ltx")).toContain("source = meshes\\first.glb");
  });

  it("should refuse to replace a model without force", () => {
    expect(refused).toMatchSnapshot();
  });

  it("should refuse a motion bank when no model has the bones it moves", () => {
    expect(lost).toMatchSnapshot();
    expect(box.json("lost.json")).toMatchSnapshot();
  });

  it("should write nothing else", () => {
    // The bind poses take the platform's own sine and cosine, whose last bit differs between machines.
    expect(
      box.manifest({
        normalized: ["imported.json", "lost.json"],
        varying: [
          "models/meshes/ogf/wpn_pm_lod.glb",
          "texts/meshes/ogf/wpn_pm_lod.bin",
          "texts/meshes/ogf/wpn_pm_lod.gltf",
          "twins/meshes/first.glb",
        ],
      })
    ).toMatchSnapshot();
  });
});
