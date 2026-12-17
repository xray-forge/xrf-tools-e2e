import { beforeAll, describe, expect, it } from "@jest/globals";

import { ADDED_WEAPON_LTX, EDITED_SYSTEM_LTX, createWorld, listPatchedEntries } from "#/xrf-cli/test/patch-worlds";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("archive xrfdb patch", () => {
  const box = new Sandbox(__filename);

  let base: CliResult;
  let patched: CliResult;
  let verify: CliResult;
  let carried: Array<string>;

  beforeAll(() => {
    const source: string = createWorld(box, "base-source");
    const target: string = createWorld(box, "target", [
      { content: EDITED_SYSTEM_LTX, path: "configs/system.ltx" },
      { content: ADDED_WEAPON_LTX, path: "configs/weapons/wpn_added.ltx" },
    ]);

    // The mod template's keys a `.db` header carries, which an `.xrfdb` volume has no place for.
    base = box.run("archive pack", [
      source,
      "--dest",
      box.at("base"),
      "--name",
      "base",
      "--xrfdb",
      "--header",
      'creator="Modder"',
      "--header",
      "level_ver=1",
    ]);
    patched = box.run("archive pack-patch", [
      box.at("base"),
      "--target",
      target,
      "--dest",
      box.at("patch"),
      "--name",
      "patch_01",
      "--xrfdb",
      "--header",
      'creator="Modder"',
      "--report",
      box.at("patched.json"),
    ]);

    carried = listPatchedEntries(box, box.at("patch"), "listed.json");
    verify = box.run("archive verify", [box.at("patch"), "--silent"]);
  });

  it("should name the header entries an xrfdb volume leaves out, and pack the rest", () => {
    expect(base).toMatchSnapshot();
  });

  it("should write the patch as one xrfdb volume over an xrfdb base", () => {
    expect(patched).toMatchSnapshot();
    expect(box.manifest().filter((file) => file.path.startsWith("patch/"))).toEqual([
      expect.objectContaining({ path: "patch/patch_01.xrfdb" }),
    ]);
  });

  it("should carry only the added and modified entries, readable again", () => {
    expect(carried).toEqual(["configs\\system.ltx", "configs\\weapons\\wpn_added.ltx"]);
    expect(verify.exitCode).toBe(0);
  });

  it("should write the expected files", () => {
    // The two copied corpora are this test's inputs, not its output.
    const written = box
      .manifest({ normalized: ["listed.json", "patched.json"] })
      .filter((file) => !file.path.startsWith("base-source/") && !file.path.startsWith("target/"));

    expect(written).toMatchSnapshot();
  });
});
