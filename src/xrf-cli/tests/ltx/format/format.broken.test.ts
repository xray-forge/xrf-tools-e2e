import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("ltx format with broken configs", () => {
  const box = new Sandbox(__filename);

  let format: CliResult;

  beforeAll(() => {
    box.write("configs/first.ltx", "[a]\ncost=100\n");
    box.write("configs/second.ltx", "[b\n");
    box.write("configs/third.ltx", "[c]\ncost = 100\n[d\n");

    format = box.run("ltx format", [box.at("configs")], { expectExit: 1 });
  });

  it("should name every broken file", () => {
    expect(format).toMatchSnapshot();
  });

  it("should leave the others unchanged", () => {
    expect(box.text("configs/first.ltx")).toEqual(["[a]", "cost=100"]);
  });
});
