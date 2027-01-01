import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, sha, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * A PNG of one pixel.
 */
const PICTURE: Buffer = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

describe("model link-textures", () => {
  const box = new Sandbox(__filename);

  let linked: CliResult;
  let replaced: CliResult;
  let before: string;

  beforeAll(() => {
    const model: string = box.at("models/models/ogf/wpn_pm_lod.glb");

    box.run("model import-xray", [gamedata("meshes/ogf/wpn_pm_lod.ogf"), "--dest", box.at("models")]);
    before = sha(model);
    linked = box.run("model link-textures", [box.at("models"), "--report", box.at("linked.json")]);

    // An export puts a copy of the texture beside the model.
    const text: string = box.at("texts/models/ogf/wpn_pm_lod.gltf");

    box.run("model import-xray", [
      gamedata("meshes/ogf/wpn_pm_lod.ogf"),
      "--dest",
      box.at("texts"),
      "--format",
      "gltf",
    ]);
    box.write("texts/textures/wpn/wpn_pm.png", "");
    fs.writeFileSync(box.at("texts/textures/wpn/wpn_pm.png"), PICTURE);
    fs.writeFileSync(box.at("texts/models/ogf/copy.png"), PICTURE);

    const document = JSON.parse(fs.readFileSync(text, "utf8"));

    document.images = [{ uri: "copy.png" }];
    document.textures = [{ source: 0 }];
    document.materials[0].pbrMetallicRoughness = { baseColorTexture: { index: 0 } };
    fs.writeFileSync(text, JSON.stringify(document));
    replaced = box.run("model link-textures", [box.at("texts")]);
  });

  it("should name the texture in place of its copy, and tell that the copy is not used any more", () => {
    expect(replaced).toMatchSnapshot();
    expect(box.json("texts/models/ogf/wpn_pm_lod.gltf")).toMatchObject({
      images: [{ uri: "../../textures/wpn/wpn_pm.png" }],
    });
  });

  it("should leave a model without pictures as it is", () => {
    expect(linked).toMatchSnapshot();
    expect(box.json("linked.json")).toMatchSnapshot();
    expect(sha(box.at("models/models/ogf/wpn_pm_lod.glb"))).toBe(before);
  });
});
