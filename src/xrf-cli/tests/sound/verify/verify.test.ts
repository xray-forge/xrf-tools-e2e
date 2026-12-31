import { beforeAll, describe, expect, it } from "@jest/globals";

import { resource } from "#/xrf-cli/test/constants";
import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("sound verify", () => {
  const box = new Sandbox(__filename);

  let passed: CliResult;
  let faulty: CliResult;
  let alone: CliResult;
  let layered: CliResult;
  let closed: CliResult;
  let empty: CliResult;

  beforeAll(() => {
    const sound: string = resource("sounds/no_sound.ogg");

    box.copyIn(sound, "game/sounds/weapons/shot.ogg");
    box.write("game/definitions/sounds/weapons.ltx", "[sound.shot]\nfiles = sounds\\weapons\\shot.ogg\n");
    passed = box.run("sound verify", [box.at("game"), "--report", box.at("passed.json")]);

    box.copyTruncated(sound, "faulty/sounds/weapons/shot.ogg", 100);
    box.write("faulty/definitions/sounds/weapons.ltx", "[sound.reload]\nfiles = sounds\\weapons\\reload.ogg\n");
    faulty = box.run("sound verify", [box.at("faulty"), "--report", box.at("faulty.json")], { expectExit: 3 });

    // A mod names a sound that only the game under it has.
    box.write("mod/definitions/sounds/mod.ltx", "[sound.mod_shot]\nfiles = sounds\\weapons\\shot.ogg\n");
    alone = box.run("sound verify", [box.at("mod")], { expectExit: 3 });
    layered = box.run("sound verify", [box.at("mod"), "--root", box.at("game")]);

    const archive: string = box.write("sounds.db0", "no archive");

    closed = box.run("sound verify", [box.at("mod"), "--root", archive], { expectExit: 1 });
    empty = box.run("sound verify", [resource("base")], { expectExit: 1 });
  });

  it("should pass a tree whose sounds and definitions agree", () => {
    expect(passed).toMatchSnapshot();
    expect(box.json("passed.json")).toMatchSnapshot();
  });

  it("should fail a sound that does not decode and a definition of a file that is not there", () => {
    expect(faulty).toMatchSnapshot();
    expect(box.json("faulty.json")).toMatchSnapshot();
  });

  it("should find the sounds of a mod in a further root", () => {
    expect(alone).toMatchSnapshot();
    expect(layered).toMatchSnapshot();
  });

  it("should refuse a further root that does not open", () => {
    expect(closed).toMatchSnapshot();
  });

  it("should refuse a tree without sounds", () => {
    expect(empty).toMatchSnapshot();
  });

  it("should write nothing but the reports", () => {
    expect(box.manifest({ normalized: ["passed.json", "faulty.json"] })).toMatchSnapshot();
  });
});
