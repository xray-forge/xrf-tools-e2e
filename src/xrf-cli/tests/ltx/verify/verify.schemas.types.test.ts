import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * What a schema can say of a value beyond the name of its type.
 */
describe("ltx verify schemas types", () => {
  const box = new Sandbox(__filename);

  let valid: CliResult;
  let broken: CliResult;
  let said: string;

  beforeAll(() => {
    const schema: string = [
      "[$weapon]",
      "misfire_probability = { type = f32, minimum = 0, maximum = 1 }",
      "mass = { type = f32, exclusive_minimum = 0 }",
      "recoil = { tuple = [f32, f32, ?string] }",
      "fire_modes = { items = i8, max_items = 2 }",
      "scope_status = { enum = [0, 1, 2], default = 0 }",
      'scope_status.enum_descriptions.2 = "Can be put on and taken off."',
      "scope_status.mapping.2 = $weapon_scope",
      '"bone_\\d+" = f32',
      "",
      "[$weapon_scope]",
      "scope_name = section",
      "",
    ].join("\n");

    box.write("valid/weapons.schema.ltx", schema);
    box.write(
      "valid/system.ltx",
      [
        "[wpn_addon_scope]",
        "",
        "[wpn_plain]",
        "$schema = $weapon",
        "misfire_probability = 1",
        "mass = 0.5",
        "recoil = 1, 2",
        "fire_modes = 1, -1",
        "bone_12 = 0.5",
        "",
        "[wpn_scoped]:wpn_plain",
        "recoil = 1, 2, slow",
        "scope_status = 2",
        "scope_name = wpn_addon_scope",
        "",
      ].join("\n")
    );

    box.write("broken/weapons.schema.ltx", schema);
    box.write(
      "broken/system.ltx",
      [
        "[wpn_broken]",
        "$schema = $weapon",
        "misfire_probability = 5",
        "mass = 0",
        "recoil = 1",
        "fire_modes = 1, 3, -1",
        "bone_12 = heavy",
        "bone_left = 1",
        "scope_status = 2",
        "",
        "[wpn_unscoped]",
        "$schema = $weapon",
        "misfire_probability = 0",
        "mass = 1",
        "recoil = 1, 2",
        "fire_modes = 1",
        "scope_status = 0",
        "scope_name = wpn_broken",
        "",
      ].join("\n")
    );

    valid = box.run("ltx verify", [box.at("valid")]);
    broken = box.run("ltx verify", [box.at("broken")], { expectExit: 3 });

    said = [...broken.stdout, ...broken.stderr].join("\n");
  });

  it("should accept values at their limits and a field left to its default", () => {
    expect(valid).toMatchSnapshot();
  });

  it("should report every value that breaks its type", () => {
    expect(broken).toMatchSnapshot();
  });

  it("should judge a field named by a pattern, and refuse a name that the pattern misses", () => {
    expect(said).toContain("[wpn_broken] bone_12 :");
    expect(said).toContain("[wpn_broken] bone_left : is not in the schema");
  });

  it("should ask for the fields that a word brings, and refuse them beside another word", () => {
    expect(said).toContain("[wpn_broken] scope_name : is missing");
    expect(said).toContain("[wpn_unscoped] scope_name : is not in the schema");
  });
});
