import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("archive pack skip list", () => {
  const box = new Sandbox(__filename);

  let skipped: CliResult;
  let kept: CliResult;

  beforeAll(() => {
    // readme.txt is on the built-in skip list of editor and source leftovers.
    const source = box.copyIn(gamedata("configs"), "source");

    box.write("source/readme.txt", "leftover\n");
    // So is a mod's own terrain, which the command warns about.
    box.write("source/textures/terrain/terrain_mod.dds", "terrain\n");

    skipped = box.run("archive pack", [source, "--dest", box.at("skipped"), "--name", "a"]);
    kept = box.run("archive pack", [source, "--dest", box.at("kept"), "--name", "a", "--no-skip-list"]);
  });

  it("should skip editor leftovers by default and warn about the texture", () => {
    expect(skipped).toMatchSnapshot();
  });

  it("should keep them when the skip list is off", () => {
    expect(kept).toMatchSnapshot();
  });

  // Keeping more files has to change the archive, which is what proves the flag did something
  // rather than being accepted and ignored.
  it("should produce a different archive with the skip list off", () => {
    expect(box.sha("kept/a.db")).not.toBe(box.sha("skipped/a.db"));
  });

  it("should write the expected files", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
