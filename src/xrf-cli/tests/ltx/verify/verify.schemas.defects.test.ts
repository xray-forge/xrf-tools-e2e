import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * Mistakes in the schema files themselves, and a config that includes one.
 */
describe("ltx verify schemas defects", () => {
  const box = new Sandbox(__filename);

  let verify: CliResult;
  let said: string;

  beforeAll(() => {
    box.write(
      "configs/weapons.schema.ltx",
      [
        "[$weapon]:$missing_parent",
        "cost = u33",
        "mass = { type = f32, minimun = 0 }",
        "hud = $weapon_hud",
        "kind = string",
        "",
      ].join("\n")
    );
    box.write("configs/scopes.schema.ltx", "[$scope]\nmagnification = f32\n");
    box.write("configs/system.ltx", "[wpn_ak74]\n$schema = $weapon\ncost = anything\n");
    box.write("configs/scopes.ltx", '#include "scopes.schema.ltx"\n\n[scope]\n$schema = $scope\nmagnification = 4\n');

    verify = box.run("ltx verify", [box.at("configs")], { expectExit: 3 });

    said = [...verify.stdout, ...verify.stderr].join("\n");
  });

  it("should report every mistake at once", () => {
    expect(verify).toMatchSnapshot();
  });

  it("should not judge a value by a type that does not read", () => {
    expect(said).not.toContain("[wpn_ak74] cost");
  });

  it("should still judge the section by the lines that read", () => {
    expect(said).toContain("[wpn_ak74] kind : is missing");
  });
});
