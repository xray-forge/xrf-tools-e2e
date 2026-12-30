import { beforeAll, describe, expect, it } from "@jest/globals";

import { Sandbox, type CliResult } from "#/xrf-cli/test/sandbox";

describe("model export-blender-template", () => {
  const box = new Sandbox(__filename);

  let written: CliResult;
  let refused: CliResult;

  beforeAll(() => {
    written = box.run("model export-blender-template", ["--dest", box.at("template.zip")]);
    refused = box.run("model export-blender-template", ["--dest", box.at("template.zip")], { expectExit: 1 });
  });

  it("should write the same archive every time", () => {
    expect(written).toMatchSnapshot();
    expect(box.manifest()).toMatchSnapshot();
  });

  it("should refuse to replace a file without force", () => {
    expect(refused).toMatchSnapshot();
  });
});
