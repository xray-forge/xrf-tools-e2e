import * as fs from "node:fs";

import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("model verify", () => {
  const box = new Sandbox(__filename);

  let imported: CliResult;
  let renamed: CliResult;
  let empty: CliResult;
  let layered: CliResult;

  beforeAll(() => {
    const model: string = "models/models/ogf/wpn_pm_lod.glb";

    box.run("model import-xray", [gamedata("meshes/ogf/wpn_pm_lod.ogf"), "--dest", box.at("models")]);
    imported = box.run("model verify", [box.at("models"), "--report", box.at("imported.json")]);

    // A root under the input has a fault of its own, and is given from the working directory.
    box.write("game/definitions/models/broken.ltx", "[model.broken\n");
    layered = box.run("model verify", [box.at("models"), "--root", "./game"]);

    // As long as the name it replaces, so that nothing in the file moves.
    const bytes: string = fs.readFileSync(box.at(model), "latin1");
    const name: string = "wpn\\\\wpn_pm\\\\models";

    expect(bytes).toContain(name);
    fs.writeFileSync(box.at(model), bytes.replace(name, "Material".padEnd(name.length, "_")), "latin1");

    renamed = box.run("model verify", [box.at(model), "--report", box.at("renamed.json")], { expectExit: 3 });
    empty = box.run("model verify", [gamedata("meshes/ogf")], { expectExit: 1 });
  });

  it("should pass an imported model and warn of a texture that is not there", () => {
    expect(imported).toMatchSnapshot();
    expect(box.json("imported.json")).toMatchSnapshot();
  });

  it("should fail a model whose material names no texture", () => {
    expect(renamed).toMatchSnapshot();
    expect(box.json("renamed.json")).toMatchSnapshot();
  });

  it("should only warn of a definition file of another root that does not read", () => {
    expect(layered).toMatchSnapshot();
  });

  it("should refuse a directory without models", () => {
    expect(empty).toMatchSnapshot();
  });
});
