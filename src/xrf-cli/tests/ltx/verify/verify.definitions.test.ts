import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

/**
 * Definition files of the native game, checked against schemas from another directory.
 */
describe("ltx verify --schemas", () => {
  const box = new Sandbox(__filename);

  let valid: CliResult;
  let broken: CliResult;
  let empty: CliResult;
  let said: string;

  beforeAll(() => {
    box.write(
      "schemas/weapon.schema.ltx",
      [
        "[$weapon]",
        "@kind = weapon",
        "magazine_size = { type = u16, minimum = 1 }",
        "fire = $weapon.fire",
        "scope = { reference = $scope, optional = true }",
        "",
        "[$weapon.fire]",
        "rate = { type = f32, exclusive_minimum = 0 }",
        "modes = { items = { enum = [single, automatic] }, min_items = 1 }",
        "",
      ].join("\n")
    );
    box.write(
      "schemas/scope.schema.ltx",
      [
        "[$scope]",
        "@kind = scope",
        "@built_in = [iron_sights]",
        "magnification = { type = f32, default = 4 }",
        "",
      ].join("\n")
    );

    box.write(
      "valid/weapons.ltx",
      [
        "[weapon.wpn_ak74]",
        "magazine_size = 30",
        "scope = pso_1",
        "",
        "[weapon.wpn_ak74.fire]",
        "rate = 600",
        "modes = single, automatic",
        "",
        "[weapon.wpn_pm]",
        "magazine_size = 8",
        "scope = iron_sights",
        "fire = { rate = 300, modes = [single] }",
        "",
      ].join("\n")
    );
    box.write("valid/scopes.ltx", "[scope.pso_1]\n");

    box.write(
      "broken/weapons.ltx",
      [
        "[weapon.wpn_ak74]",
        "magazine_size = 0",
        "scope = pso_2",
        "colour = black",
        "fire.modes = single, burst",
        "",
        "[grenade.f1]",
        "",
      ].join("\n")
    );

    box.write("configs/system.ltx", "[system]\n");

    valid = box.run("ltx verify", [box.at("valid"), "--schemas", box.at("schemas")]);
    broken = box.run("ltx verify", [box.at("broken"), "--schemas", box.at("schemas")], { expectExit: 3 });
    empty = box.run("ltx verify", [box.at("valid"), "--schemas", box.at("configs")], { expectExit: 1 });

    said = [...broken.stdout, ...broken.stderr].join("\n");
  });

  it("should accept definitions that fit, wherever their parts and references are written", () => {
    expect(valid).toMatchSnapshot();
  });

  it("should report every mistake at its file and line", () => {
    expect(broken).toMatchSnapshot();
  });

  it("should report a reference to what no definition declares", () => {
    expect(said).toContain("[weapon.wpn_ak74] scope: nothing declares [scope.pso_2]");
  });

  it("should refuse a directory with no schema of a kind", () => {
    expect(empty).toMatchSnapshot();
  });
});
