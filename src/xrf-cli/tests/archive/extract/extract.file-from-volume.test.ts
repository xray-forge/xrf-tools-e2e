import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox, sha, type CliResult } from "#/xrf-cli/test/sandbox";

describe("archive extract file from one volume", () => {
  const box = new Sandbox(__filename);

  let result: CliResult;
  let respelled: CliResult;

  beforeAll(() => {
    box.run("archive pack", [gamedata("configs"), "--dest", box.at("packed"), "--name", "fixture"]);

    result = box.run("archive extract", [
      box.at("packed/fixture.db"),
      "--file",
      "system.ltx",
      "--dest",
      box.at("system.ltx"),
    ]);
    respelled = box.run("archive extract", [
      box.at("packed/fixture.db"),
      "--file",
      "Gameplay/Dialogs.XML",
      "--dest",
      box.at("dialogs.xml"),
    ]);
  });

  it("should extract the selected file byte for byte", () => {
    expect(result).toMatchSnapshot();
    expect(box.sha("system.ltx")).toBe(sha(gamedata("configs/system.ltx")));
  });

  it("should find the file by a path in another case and with forward slashes", () => {
    expect(respelled).toMatchSnapshot();
    expect(box.sha("dialogs.xml")).toBe(sha(gamedata("configs/gameplay/dialogs.xml")));
  });

  it("should write the expected files", () => {
    expect(box.manifest()).toMatchSnapshot();
  });
});
