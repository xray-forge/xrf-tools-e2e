import { beforeAll, describe, expect, it } from "@jest/globals";

import { gamedata } from "#/xrf-cli/test/constants";
import { Sandbox } from "#/xrf-cli/test/sandbox";

/**
 * What `xray-particle info` reports to a machine.
 */
describe("xray-particle info report", () => {
  const box = new Sandbox(__filename);

  beforeAll(() => {
    box.run("xray-particle info", [gamedata("particles.xr"), "--silent", "--report", box.at("report.json")]);
  });

  it("should report the effect and group counts of a library", () => {
    expect(box.json("report.json")).toMatchSnapshot();
  });
});
